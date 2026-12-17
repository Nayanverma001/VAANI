import { TARGET_AUDIO_SAMPLE_RATE, downsampleFloat32 } from "@flow/core";
import type { MeetingTrackRole } from "@flow/core";

const MEETING_WORKLET_CODE = `
class MeetingPcmProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const firstInput = inputs[0];
    if (firstInput && firstInput[0] && firstInput[0].length > 0) {
      const chunk = new Float32Array(firstInput[0]);
      this.port.postMessage(chunk, [chunk.buffer]);
    }
    return true;
  }
}
registerProcessor("vaani-meeting-pcm", MeetingPcmProcessor);
`;

interface TrackPipeline {
  track: MeetingTrackRole;
  context: AudioContext;
  stream: MediaStream;
  source: MediaStreamAudioSourceNode;
  worklet: AudioWorkletNode;
  sinkGain: GainNode;
  pending: number[];
}

function encodeFloat32ToInt16Bytes(samples: Float32Array): Uint8Array {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(i * 2, Math.round(clamped * 32767), true);
  }
  return bytes;
}

/**
 * Dual-track browser/Electron capture opening Microphone ("me") and WASAPI Loopback ("others")
 * into memory-only 16 kHz Int16 PCM batches without writing anything to disk.
 */
export class MeetingAudioCapture {
  private pipelines: TrackPipeline[] = [];
  private paused = false;
  private active = false;
  private suppressOthersUntilMs = 0;

  isActive(): boolean {
    return this.active;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  /**
   * Software echo-gating guard when browser display-media loopback fallback is used.
   * Suppresses "others" frames while Vaani speaks locally plus a 350 ms acoustic decay window.
   */
  setSuppressOthers(suppressed: boolean): void {
    this.suppressOthersUntilMs = suppressed
      ? Number.POSITIVE_INFINITY
      : Date.now() + 350;
  }

  async start(params: {
    micDeviceId: string;
    skipLoopback?: boolean;
    onChunk: (track: MeetingTrackRole, int16Bytes: Uint8Array) => void;
    onLoopbackUnavailable?: (reason: string) => void;
  }): Promise<void> {
    if (this.active) return;
    this.active = true;
    this.paused = false;
    this.suppressOthersUntilMs = 0;

    const micStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        ...(params.micDeviceId && params.micDeviceId !== "default"
          ? { deviceId: { exact: params.micDeviceId } }
          : {}),
      },
      video: false,
    });

    const micPipeline = await this.openPipeline("me", micStream, params.onChunk);
    this.pipelines.push(micPipeline);

    if (params.skipLoopback) {
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        audio: true,
        video: { width: 16, height: 16, frameRate: 1 },
      });

      // Immediately discard the dummy screen video track so only system loopback audio stays live
      for (const videoTrack of displayStream.getVideoTracks()) {
        videoTrack.stop();
        displayStream.removeTrack(videoTrack);
      }

      if (displayStream.getAudioTracks().length > 0) {
        const sysPipeline = await this.openPipeline(
          "others",
          displayStream,
          params.onChunk
        );
        this.pipelines.push(sysPipeline);
      } else {
        params.onLoopbackUnavailable?.(
          "System loopback track unavailable — capturing microphone only."
        );
      }
    } catch {
      params.onLoopbackUnavailable?.(
        "System loopback audio could not be opened — capturing microphone only."
      );
    }
  }

  private async openPipeline(
    track: MeetingTrackRole,
    stream: MediaStream,
    onChunk: (track: MeetingTrackRole, int16Bytes: Uint8Array) => void
  ): Promise<TrackPipeline> {
    const context = new AudioContext();
    await context.resume();

    const blob = new Blob([MEETING_WORKLET_CODE], { type: "application/javascript" });
    const moduleUrl = URL.createObjectURL(blob);
    try {
      await context.audioWorklet.addModule(moduleUrl);
    } finally {
      URL.revokeObjectURL(moduleUrl);
    }

    const source = context.createMediaStreamSource(stream);
    const worklet = new AudioWorkletNode(context, "vaani-meeting-pcm");
    const sinkGain = context.createGain();
    sinkGain.gain.value = 0;

    const batchSize = Math.floor((TARGET_AUDIO_SAMPLE_RATE * 200) / 1000);
    const pipeline: TrackPipeline = {
      track,
      context,
      stream,
      source,
      worklet,
      sinkGain,
      pending: [],
    };

    worklet.port.onmessage = (event: MessageEvent<Float32Array>) => {
      if (!this.active || this.paused) return;
      if (track === "others" && Date.now() < this.suppressOthersUntilMs) {
        pipeline.pending.length = 0;
        return;
      }
      const downsampled = downsampleFloat32(
        event.data,
        context.sampleRate,
        TARGET_AUDIO_SAMPLE_RATE
      );
      for (let i = 0; i < downsampled.length; i++) {
        pipeline.pending.push(downsampled[i] ?? 0);
      }
      while (pipeline.pending.length >= batchSize) {
        const slice = Float32Array.from(pipeline.pending.splice(0, batchSize));
        onChunk(track, encodeFloat32ToInt16Bytes(slice));
      }
    };

    source.connect(worklet);
    worklet.connect(sinkGain);
    sinkGain.connect(context.destination);

    return pipeline;
  }

  async stop(): Promise<void> {
    this.active = false;
    const activePipelines = this.pipelines.splice(0);
    for (const p of activePipelines) {
      p.pending.length = 0;
      p.worklet.port.close();
      p.worklet.disconnect();
      p.source.disconnect();
      p.sinkGain.disconnect();
      for (const track of p.stream.getTracks()) {
        track.stop();
      }
      if (p.context.state !== "closed") {
        await p.context.close().catch(() => undefined);
      }
    }
  }
}
