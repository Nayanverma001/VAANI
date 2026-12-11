import {
  TARGET_AUDIO_SAMPLE_RATE,
  calculateAudioLevels,
  downsampleFloat32,
  encodeWavMono16Bit,
  evaluateRecordedAudio,
  type AudioRejectionReason,
} from "@flow/core";
import { classifyMicrophoneError } from "./retry-queue.js";

export interface AudioInputDevice {
  deviceId: string;
  label: string;
}

export interface RecordedClipResult {
  accepted: boolean;
  reason: AudioRejectionReason;
  durationMs: number;
  peakLevel: number;
  rmsLevel: number;
  sampleRate: number;
  wavBytes: Uint8Array | null;
}

/**
 * Plain JS AudioWorklet processor loaded via a Blob URL so it runs smoothly
 * in both Vite dev server and Electron file:// production builds.
 */
const PCM_CAPTURE_WORKLET_CODE = `
class PcmCaptureProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const firstInput = inputs[0];
    if (firstInput && firstInput[0] && firstInput[0].length > 0) {
      // Copy channel 0 samples so transferring won't detach Chromium's internal audio buffer
      const chunk = new Float32Array(firstInput[0]);
      this.port.postMessage(chunk, [chunk.buffer]);
    }
    return true;
  }
}
registerProcessor("flow-pcm-capture", PcmCaptureProcessor);
`;

/**
 * Enumerates available microphone input devices.
 * Note: browsers may hide labels until microphone permission has been granted once.
 */
export async function listAudioInputDevices(): Promise<AudioInputDevice[]> {
  if (!navigator.mediaDevices?.enumerateDevices) {
    return [];
  }

  const devices = await navigator.mediaDevices.enumerateDevices();
  const mics = devices.filter((device) => device.kind === "audioinput");

  return mics.map((mic, index) => ({
    deviceId: mic.deviceId || "default",
    label: mic.label?.trim() || `Microphone ${index + 1}`,
  }));
}

/**
 * Captures mono microphone audio via WebAudio AudioWorklet, emits live loudness
 * levels (0..1) while speaking, and returns a validated 16 kHz mono WAV buffer on stop.
 */
export class MicrophoneRecorder {
  private audioContext: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private sinkGainNode: GainNode | null = null;
  private chunks: Float32Array[] = [];
  private sampleRate = 48_000;
  private recording = false;

  isRecording(): boolean {
    return this.recording;
  }

  async start(
    deviceId: string,
    onLevel: (level: number) => void
  ): Promise<void> {
    if (this.recording) {
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Microphone recording is not available in this environment.");
    }

    const audioConstraints: MediaTrackConstraints = {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      ...(deviceId && deviceId !== "default" ? { deviceId: { exact: deviceId } } : {}),
    };

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
    } catch (primaryError) {
      // Fallback to default mic if a previously saved deviceId was unplugged
      if (deviceId && deviceId !== "default") {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              channelCount: 1,
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });
        } catch (fallbackError) {
          throw new Error(classifyMicrophoneError(fallbackError), {
            cause: fallbackError,
          });
        }
      } else {
        throw new Error(classifyMicrophoneError(primaryError), {
          cause: primaryError,
        });
      }
    }

    const audioContext = new AudioContext();
    if (audioContext.state === "suspended") {
      await audioContext.resume();
    }

    const blob = new Blob([PCM_CAPTURE_WORKLET_CODE], {
      type: "application/javascript",
    });
    const workletUrl = URL.createObjectURL(blob);

    try {
      await audioContext.audioWorklet.addModule(workletUrl);
    } finally {
      URL.revokeObjectURL(workletUrl);
    }

    const sourceNode = audioContext.createMediaStreamSource(stream);
    const workletNode = new AudioWorkletNode(audioContext, "flow-pcm-capture");
    // Connect through a muted GainNode so Chromium keeps driving AudioWorklet without speaker echo
    const sinkGainNode = audioContext.createGain();
    sinkGainNode.gain.value = 0;

    this.chunks = [];
    this.sampleRate = audioContext.sampleRate;
    this.stream = stream;
    this.audioContext = audioContext;
    this.sourceNode = sourceNode;
    this.workletNode = workletNode;
    this.sinkGainNode = sinkGainNode;
    this.recording = true;

    workletNode.port.onmessage = (event: MessageEvent<Float32Array>) => {
      if (!this.recording) return;
      const chunk = event.data;
      this.chunks.push(chunk);
      const { normalizedLevel } = calculateAudioLevels(chunk);
      onLevel(normalizedLevel);
    };

    sourceNode.connect(workletNode);
    workletNode.connect(sinkGainNode);
    sinkGainNode.connect(audioContext.destination);
  }

  async stop(): Promise<RecordedClipResult> {
    if (!this.recording) {
      return {
        accepted: false,
        reason: "too_short",
        durationMs: 0,
        peakLevel: 0,
        rmsLevel: 0,
        sampleRate: TARGET_AUDIO_SAMPLE_RATE,
        wavBytes: null,
      };
    }

    this.recording = false;
    const capturedChunks = this.chunks;
    const inputSampleRate = this.sampleRate;
    this.chunks = [];

    await this.cleanupNodes();

    const totalLength = capturedChunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const merged = new Float32Array(totalLength);
    let offset = 0;
    for (const chunk of capturedChunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }

    const downsampled = downsampleFloat32(
      merged,
      inputSampleRate,
      TARGET_AUDIO_SAMPLE_RATE
    );
    const evaluation = evaluateRecordedAudio(downsampled, TARGET_AUDIO_SAMPLE_RATE);

    if (!evaluation.accepted) {
      return {
        accepted: false,
        reason: evaluation.reason,
        durationMs: evaluation.durationMs,
        peakLevel: evaluation.peak,
        rmsLevel: evaluation.rms,
        sampleRate: TARGET_AUDIO_SAMPLE_RATE,
        wavBytes: null,
      };
    }

    const wavBytes = encodeWavMono16Bit(downsampled, TARGET_AUDIO_SAMPLE_RATE);
    return {
      accepted: true,
      reason: "ok",
      durationMs: evaluation.durationMs,
      peakLevel: evaluation.peak,
      rmsLevel: evaluation.rms,
      sampleRate: TARGET_AUDIO_SAMPLE_RATE,
      wavBytes,
    };
  }

  async dispose(): Promise<void> {
    this.recording = false;
    this.chunks = [];
    await this.cleanupNodes();
  }

  private async cleanupNodes(): Promise<void> {
    this.workletNode?.port.close();
    this.workletNode?.disconnect();
    this.sourceNode?.disconnect();
    this.sinkGainNode?.disconnect();

    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
    }

    if (this.audioContext && this.audioContext.state !== "closed") {
      await this.audioContext.close();
    }

    this.workletNode = null;
    this.sourceNode = null;
    this.sinkGainNode = null;
    this.stream = null;
    this.audioContext = null;
  }
}
