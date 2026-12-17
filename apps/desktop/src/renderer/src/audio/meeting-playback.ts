import { MeetingSpeechPlaybackQueue, type SpeechPlaybackItem } from "@flow/core";
import type { MeetingPlayAudioEvent } from "../../../shared/ipc.js";

type SinkableAudioElement = HTMLAudioElement & {
  setSinkId?: (sinkId: string) => Promise<void>;
};

export interface MeetingSpeechPlayerOptions {
  onPlayingChange?: (playing: boolean) => void;
  onCatchingUp?: (droppedCount: number) => void;
}

/**
 * Local-only HTMLAudio playback engine for interpreted meeting voice.
 * Strictly plays to the user's selected output sink (`setSinkId`) in FIFO order without overlap.
 */
export class MeetingSpeechPlayer {
  private readonly queue: MeetingSpeechPlaybackQueue;
  private volume = 0.9;
  private muted = false;
  private outputDeviceId = "default";
  private activeAudio: SinkableAudioElement | null = null;
  private activeUrl: string | null = null;
  private resolveActiveWait: (() => void) | null = null;

  constructor(private readonly options?: MeetingSpeechPlayerOptions) {
    this.queue = new MeetingSpeechPlaybackQueue({
      maxLagMs: 6_000,
      playItem: (item) => this.playSingleClip(item),
      onCatchingUp: (dropped) => this.options?.onCatchingUp?.(dropped),
      onIdle: () => this.options?.onPlayingChange?.(false),
    });
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.activeAudio) {
      this.activeAudio.volume = this.muted ? 0 : this.volume;
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.activeAudio) {
      this.activeAudio.volume = muted ? 0 : this.volume;
    }
    if (muted) {
      this.stopAll();
    }
  }

  setOutputDevice(deviceId: string): void {
    this.outputDeviceId = deviceId || "default";
  }

  enqueue(event: MeetingPlayAudioEvent): void {
    if (this.muted) {
      event.audioBytes.fill(0);
      return;
    }
    const item: SpeechPlaybackItem = {
      id: event.id,
      segmentId: event.segmentId,
      speakerId: event.speakerId,
      speakerLabel: event.speakerLabel,
      audioBytes: event.audioBytes,
      mimeType: event.mimeType,
      enqueuedAtMs: event.enqueuedAtMs,
      usedClonedVoice: event.usedClonedVoice,
    };
    this.queue.enqueue(item);
  }

  stopAll(): void {
    this.queue.clear();
    if (this.activeAudio) {
      this.activeAudio.pause();
      this.activeAudio = null;
    }
    if (this.activeUrl) {
      URL.revokeObjectURL(this.activeUrl);
      this.activeUrl = null;
    }
    this.resolveActiveWait?.();
    this.resolveActiveWait = null;
    this.options?.onPlayingChange?.(false);
  }

  dispose(): void {
    this.stopAll();
    this.queue.dispose();
  }

  private async playSingleClip(item: SpeechPlaybackItem): Promise<void> {
    if (this.muted) return;

    this.options?.onPlayingChange?.(true);
    const copiedBuffer = new ArrayBuffer(item.audioBytes.byteLength);
    new Uint8Array(copiedBuffer).set(item.audioBytes);
    const blob = new Blob([copiedBuffer], { type: item.mimeType || "audio/wav" });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url) as SinkableAudioElement;
    audio.volume = this.muted ? 0 : this.volume;

    if (
      this.outputDeviceId &&
      this.outputDeviceId !== "default" &&
      typeof audio.setSinkId === "function"
    ) {
      try {
        await audio.setSinkId(this.outputDeviceId);
      } catch {
        // Fallback smoothly to OS default output sink if device unplugged
      }
    }

    this.activeAudio = audio;
    this.activeUrl = url;

    await new Promise<void>((resolve) => {
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        audio.removeEventListener("ended", done);
        audio.removeEventListener("error", done);
        URL.revokeObjectURL(url);
        if (this.activeUrl === url) this.activeUrl = null;
        if (this.activeAudio === audio) this.activeAudio = null;
        if (this.resolveActiveWait === done) this.resolveActiveWait = null;
        resolve();
      };

      this.resolveActiveWait = done;
      audio.addEventListener("ended", done, { once: true });
      audio.addEventListener("error", done, { once: true });

      void audio.play().catch(() => {
        done();
      });
    });
  }
}
