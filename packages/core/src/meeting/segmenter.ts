import {
  TARGET_AUDIO_SAMPLE_RATE,
  calculateAudioLevels,
  encodeWavMono16Bit,
} from "../audio/wav.js";
import type { MeetingTrackRole } from "../types/meeting.js";

export interface SegmentedPhrase {
  track: MeetingTrackRole;
  wavBytes: Uint8Array;
  pcmSamples: Float32Array;
  durationMs: number;
  startedAtMs: number;
  endedAtMs: number;
}

export interface MeetingSegmenterOptions {
  track: MeetingTrackRole;
  sampleRate?: number;
  /** Strict memory ring buffer cap (default 30,000 ms per Spec Rule 6). */
  maxBufferMs?: number;
  speechRmsThreshold?: number;
  minSpeechMs?: number;
  minVoicedMs?: number;
  silenceCommitMs?: number;
  softSplitMs?: number;
  maxPhraseMs?: number;
  preRollMs?: number;
}

/**
 * Pure PCM voice-activity and silence-boundary phrase chunker for live meeting audio.
 * Bounds internal audio storage strictly inside a volatile <= 30 s memory ring buffer.
 */
export class MeetingAudioSegmenter {
  readonly track: MeetingTrackRole;
  readonly sampleRate: number;
  readonly maxBufferSamples: number;

  private readonly speechRmsThreshold: number;
  private readonly minSpeechSamples: number;
  private readonly minVoicedSamples: number;
  private readonly silenceCommitSamples: number;
  private readonly softSplitMinSamples: number;
  private readonly maxPhraseSamples: number;
  private readonly preRollSamples: number;
  private readonly trailingKeepSamples: number;
  private readonly frameSamples: number;

  private preRoll: number[] = [];
  private active: number[] = [];
  private leftover: number[] = [];
  private speaking = false;
  private voicedSamples = 0;
  private trailingSilenceSamples = 0;
  private processedSamples = 0;
  private phraseStartSample = 0;

  constructor(options: MeetingSegmenterOptions) {
    this.track = options.track;
    this.sampleRate = options.sampleRate ?? TARGET_AUDIO_SAMPLE_RATE;

    const maxBufferMs = Math.min(30_000, Math.max(2_000, options.maxBufferMs ?? 30_000));
    this.maxBufferSamples = Math.floor((this.sampleRate * maxBufferMs) / 1000);

    this.speechRmsThreshold = options.speechRmsThreshold ?? 0.01;
    this.minSpeechSamples = Math.floor(
      (this.sampleRate * (options.minSpeechMs ?? 420)) / 1000
    );
    this.minVoicedSamples = Math.floor(
      (this.sampleRate * (options.minVoicedMs ?? 220)) / 1000
    );
    this.silenceCommitSamples = Math.floor(
      (this.sampleRate * (options.silenceCommitMs ?? 580)) / 1000
    );
    this.softSplitMinSamples = Math.floor(
      (this.sampleRate * (options.softSplitMs ?? 5_200)) / 1000
    );
    this.maxPhraseSamples = Math.min(
      this.maxBufferSamples,
      Math.floor((this.sampleRate * (options.maxPhraseMs ?? 9_000)) / 1000)
    );
    this.preRollSamples = Math.floor(
      (this.sampleRate * (options.preRollMs ?? 240)) / 1000
    );
    this.trailingKeepSamples = Math.floor((this.sampleRate * 240) / 1000);
    this.frameSamples = Math.max(160, Math.floor((this.sampleRate * 40) / 1000));
  }

  /**
   * Feeds mono PCM samples (`sampleRate`) and emits zero or more completed phrase WAVs.
   */
  push(samples: Float32Array): SegmentedPhrase[] {
    if (samples.length === 0) return [];

    for (let i = 0; i < samples.length; i++) {
      this.leftover.push(samples[i] ?? 0);
    }

    const emitted: SegmentedPhrase[] = [];
    while (this.leftover.length >= this.frameSamples) {
      const frame = new Float32Array(this.leftover.splice(0, this.frameSamples));
      const phrase = this.processFrame(frame);
      if (phrase) {
        emitted.push(phrase);
      }
    }

    return emitted;
  }

  /**
   * Flushes any trailing spoken audio currently buffered (e.g., on Stop/Pause).
   */
  flush(): SegmentedPhrase | undefined {
    if (this.leftover.length > 0) {
      const frame = new Float32Array(this.leftover.splice(0, this.leftover.length));
      const emitted = this.processFrame(frame);
      if (emitted) return emitted;
    }

    if (!this.speaking || this.active.length < this.minSpeechSamples) {
      this.clearActiveState();
      return undefined;
    }

    if (this.voicedSamples < this.minVoicedSamples) {
      this.clearActiveState();
      return undefined;
    }

    return this.commitActivePhrase(this.active.length);
  }

  /**
   * Zeroes and clears all buffered PCM data in memory immediately.
   */
  reset(): void {
    this.preRoll.fill(0);
    this.active.fill(0);
    this.leftover.fill(0);
    this.preRoll = [];
    this.active = [];
    this.leftover = [];
    this.speaking = false;
    this.voicedSamples = 0;
    this.trailingSilenceSamples = 0;
  }

  private processFrame(frame: Float32Array): SegmentedPhrase | undefined {
    const { rms } = calculateAudioLevels(frame);
    const frameStartSample = this.processedSamples;
    this.processedSamples += frame.length;
    const isVoiced = rms >= this.speechRmsThreshold;

    if (!this.speaking) {
      for (let i = 0; i < frame.length; i++) {
        this.preRoll.push(frame[i] ?? 0);
      }
      if (this.preRoll.length > this.preRollSamples) {
        this.preRoll.splice(0, this.preRoll.length - this.preRollSamples);
      }

      if (!isVoiced) {
        return undefined;
      }

      this.speaking = true;
      this.active = [...this.preRoll];
      this.preRoll = [];
      this.phraseStartSample = Math.max(
        0,
        frameStartSample - (this.active.length - frame.length)
      );
      this.voicedSamples = frame.length;
      this.trailingSilenceSamples = 0;
      return undefined;
    }

    for (let i = 0; i < frame.length; i++) {
      this.active.push(frame[i] ?? 0);
    }

    // Enforce hard upper memory ring bound (never exceed 30 s)
    if (this.active.length > this.maxBufferSamples) {
      const overflow = this.active.length - this.maxBufferSamples;
      this.active.splice(0, overflow);
      this.phraseStartSample += overflow;
    }

    if (isVoiced) {
      this.voicedSamples += frame.length;
      this.trailingSilenceSamples = 0;
    } else {
      this.trailingSilenceSamples += frame.length;
    }

    const pauseSamples = this.silenceCommitSamples;
    const softPauseSamples = Math.floor((this.sampleRate * 360) / 1000);

    const naturalEnd =
      this.trailingSilenceSamples >= pauseSamples &&
      this.active.length >= this.minSpeechSamples;

    const softSplit =
      this.active.length >= this.softSplitMinSamples &&
      !isVoiced &&
      this.trailingSilenceSamples >= softPauseSamples;

    const hardCap = this.active.length >= this.maxPhraseSamples;

    if (!naturalEnd && !softSplit && !hardCap) {
      return undefined;
    }

    if (this.voicedSamples < this.minVoicedSamples) {
      this.clearActiveState();
      return undefined;
    }

    const trimSilence = Math.max(0, this.trailingSilenceSamples - this.trailingKeepSamples);
    let keepLength = Math.max(1, this.active.length - trimSilence);

    // On hard maxPhraseMs splits, find the quietest 40ms valley in the last 500ms
    // so continuous speech cuts between words instead of chopping mid-syllable.
    if (hardCap && !naturalEnd && !softSplit && this.active.length > this.frameSamples * 14) {
      const scanWindow = Math.min(
        Math.floor(this.sampleRate * 0.8),
        this.active.length - this.minSpeechSamples
      );
      let bestPos = this.active.length;
      let bestRms = Number.POSITIVE_INFINITY;
      for (
        let end = this.active.length;
        end >= this.active.length - scanWindow;
        end -= this.frameSamples
      ) {
        const start = Math.max(0, end - this.frameSamples);
        let sumSq = 0;
        for (let i = start; i < end; i++) {
          const s = this.active[i] ?? 0;
          sumSq += s * s;
        }
        const rms = Math.sqrt(sumSq / Math.max(1, end - start));
        if (rms < bestRms) {
          bestRms = rms;
          bestPos = end;
        }
      }
      keepLength = Math.max(1, bestPos);
    }

    return this.commitActivePhrase(keepLength);
  }

  private commitActivePhrase(keepLength: number): SegmentedPhrase {
    const slice = this.active.slice(0, keepLength);
    const pcmSamples = Float32Array.from(slice);
    const wavBytes = encodeWavMono16Bit(pcmSamples, this.sampleRate);
    const startedAtMs = Math.round((this.phraseStartSample / this.sampleRate) * 1000);
    const durationMs = Math.round((pcmSamples.length / this.sampleRate) * 1000);
    const endedAtMs = startedAtMs + durationMs;

    this.clearActiveState();

    return {
      track: this.track,
      wavBytes,
      pcmSamples,
      durationMs,
      startedAtMs,
      endedAtMs,
    };
  }

  private clearActiveState(): void {
    this.active.fill(0);
    this.active = [];
    this.preRoll.fill(0);
    this.preRoll = [];
    this.speaking = false;
    this.voicedSamples = 0;
    this.trailingSilenceSamples = 0;
  }
}
