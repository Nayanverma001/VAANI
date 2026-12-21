import type { MeetingPlayAudioEvent } from "../../../shared/ipc.js";

type SinkableAudioContext = AudioContext & {
  setSinkId?: (sinkId: string) => Promise<void>;
};

export interface MeetingSpeechPlayerOptions {
  onPlayingChange?: (playing: boolean) => void;
  onCatchingUp?: (droppedCount: number) => void;
}

const MAX_NEW_UTTERANCE_LAG_MS = 8_000;
const PCM_RATE_RE = /rate=(\d+)/i;

function isRiffWavBytes(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength >= 4 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46
  );
}

function decodeLinear16PcmToAudioBuffer(
  ctx: AudioContext,
  pcmBytes: Uint8Array,
  sampleRate: number
): AudioBuffer | null {
  const sampleCount = Math.floor(pcmBytes.byteLength / 2);
  if (sampleCount <= 0) return null;
  const buffer = ctx.createBuffer(1, sampleCount, sampleRate);
  const channel = buffer.getChannelData(0);
  const view = new DataView(pcmBytes.buffer, pcmBytes.byteOffset, sampleCount * 2);
  for (let i = 0; i < sampleCount; i++) {
    channel[i] = view.getInt16(i * 2, true) / 32768;
  }
  return buffer;
}

/**
 * Gapless WebAudio streaming playback scheduler for interpreted meeting voice.
 * Handles both raw `linear16` PCM streams (zero decode overhead, zero inter-chunk clicks)
 * and standalone WAV fallback clips onto a single `setSinkId`-aware AudioContext.
 */
export class MeetingSpeechPlayer {
  private ctx: SinkableAudioContext | null = null;
  private gainNode: GainNode | null = null;
  private volume = 0.9;
  private muted = false;
  private outputDeviceId = "default";
  private nextStartTime = 0;
  private activeSources = new Set<AudioBufferSourceNode>();
  private startedSegments: string[] = [];
  private decodeChain: Promise<void> = Promise.resolve();
  private generation = 0;
  private playing = false;

  constructor(private readonly options?: MeetingSpeechPlayerOptions) {}

  private async ensureContext(): Promise<SinkableAudioContext | null> {
    if (!this.ctx || this.ctx.state === "closed") {
      try {
        const ctx = new AudioContext() as SinkableAudioContext;
        const gain = ctx.createGain();
        gain.gain.value = this.muted ? 0 : this.volume;
        gain.connect(ctx.destination);
        this.ctx = ctx;
        this.gainNode = gain;
        this.nextStartTime = 0;

        if (
          this.outputDeviceId &&
          this.outputDeviceId !== "default" &&
          typeof ctx.setSinkId === "function"
        ) {
          await ctx.setSinkId(this.outputDeviceId).catch(() => undefined);
        }
      } catch {
        return null;
      }
    }
    if (this.ctx.state === "suspended") {
      await this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private setPlaying(next: boolean): void {
    if (this.playing !== next) {
      this.playing = next;
      this.options?.onPlayingChange?.(next);
    }
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setValueAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime
      );
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setValueAtTime(
        muted ? 0 : this.volume,
        this.ctx.currentTime
      );
    }
    if (muted) {
      this.stopAll();
    }
  }

  setOutputDevice(deviceId: string): void {
    const clean = deviceId || "default";
    if (clean === this.outputDeviceId) return;
    this.outputDeviceId = clean;
    if (this.ctx && typeof this.ctx.setSinkId === "function") {
      void this.ctx.setSinkId(clean).catch(() => undefined);
    }
  }

  enqueue(event: MeetingPlayAudioEvent): void {
    if (this.muted) {
      event.audioBytes.fill(0);
      return;
    }

    const alreadyStarted = this.startedSegments.includes(event.segmentId);
    // Never drop continuation chunks of a sentence that already started playing;
    // only skip stale brand-new utterances when heavily behind live speech.
    if (
      !alreadyStarted &&
      Date.now() - event.enqueuedAtMs > MAX_NEW_UTTERANCE_LAG_MS &&
      this.activeSources.size > 0
    ) {
      event.audioBytes.fill(0);
      this.options?.onCatchingUp?.(1);
      return;
    }

    if (!alreadyStarted) {
      this.startedSegments.push(event.segmentId);
      if (this.startedSegments.length > 24) {
        this.startedSegments.shift();
      }
    }

    const mimeType = event.mimeType;
    const isWav = isRiffWavBytes(event.audioBytes);
    const copiedBytes = new Uint8Array(event.audioBytes.byteLength);
    copiedBytes.set(event.audioBytes);
    event.audioBytes.fill(0);
    const enqueueGen = this.generation;

    this.decodeChain = this.decodeChain
      .then(async () => {
        if (this.muted || enqueueGen !== this.generation) return;
        const ctx = await this.ensureContext();
        if (!ctx || !this.gainNode || enqueueGen !== this.generation) return;

        let buffer: AudioBuffer | null;
        if (isWav) {
          const wavBuf = new ArrayBuffer(copiedBytes.byteLength);
          new Uint8Array(wavBuf).set(copiedBytes);
          try {
            buffer = await ctx.decodeAudioData(wavBuf);
          } catch {
            return;
          }
        } else {
          const rateMatch = PCM_RATE_RE.exec(mimeType);
          const sampleRate = rateMatch ? Number(rateMatch[1]) : 22_050;
          const safeRate =
            Number.isFinite(sampleRate) && sampleRate >= 8_000 && sampleRate <= 96_000
              ? sampleRate
              : 22_050;
          buffer = decodeLinear16PcmToAudioBuffer(ctx, copiedBytes, safeRate);
        }

        if (
          !buffer ||
          this.muted ||
          ctx.state === "closed" ||
          enqueueGen !== this.generation
        ) {
          return;
        }

        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(this.gainNode);

        // Give a 40 ms jitter cushion when starting from idle; schedule back-to-back seamlessly when active
        const startAt =
          this.nextStartTime > ctx.currentTime
            ? this.nextStartTime
            : ctx.currentTime + 0.04;
        this.nextStartTime = startAt + buffer.duration;

        this.activeSources.add(source);
        this.setPlaying(true);

        source.onended = () => {
          source.disconnect();
          this.activeSources.delete(source);
          if (this.activeSources.size === 0) {
            this.nextStartTime = 0;
            this.setPlaying(false);
          }
        };

        source.start(startAt);
      })
      .catch(() => undefined);
  }

  stopAll(): void {
    this.generation += 1;
    this.startedSegments = [];
    for (const source of this.activeSources) {
      try {
        source.stop();
        source.disconnect();
      } catch {
        // Ignore already-stopped source
      }
    }
    this.activeSources.clear();
    this.nextStartTime = 0;
    this.setPlaying(false);
  }

  dispose(): void {
    this.stopAll();
    if (this.ctx && this.ctx.state !== "closed") {
      void this.ctx.close().catch(() => undefined);
    }
    this.ctx = null;
    this.gainNode = null;
  }
}
