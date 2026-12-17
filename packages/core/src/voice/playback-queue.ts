export interface SpeechPlaybackItem {
  id: string;
  segmentId: string;
  speakerId: string;
  speakerLabel: string;
  audioBytes: Uint8Array;
  mimeType: string;
  enqueuedAtMs: number;
  usedClonedVoice: boolean;
}

export interface SpeechPlaybackQueueOptions {
  /** Maximum age (ms) before older queued phrases are dropped to catch up (default 6000 ms). */
  maxLagMs?: number;
  playItem: (item: SpeechPlaybackItem) => Promise<void>;
  onCatchingUp?: (droppedCount: number) => void;
  onIdle?: () => void;
  now?: () => number;
}

/**
 * Sequential FIFO speech playback queue that never overlaps audio clips and skips
 * stale backlogged items when queue delay exceeds `maxLagMs`.
 */
export class MeetingSpeechPlaybackQueue {
  private readonly items: SpeechPlaybackItem[] = [];
  private readonly maxLagMs: number;
  private readonly playItem: (item: SpeechPlaybackItem) => Promise<void>;
  private readonly onCatchingUp?: (droppedCount: number) => void;
  private readonly onIdle?: () => void;
  private readonly now: () => number;
  private draining = false;
  private disposed = false;

  constructor(options: SpeechPlaybackQueueOptions) {
    this.maxLagMs = options.maxLagMs ?? 6_000;
    this.playItem = options.playItem;
    this.onCatchingUp = options.onCatchingUp;
    this.onIdle = options.onIdle;
    this.now = options.now ?? (() => Date.now());
  }

  enqueue(item: SpeechPlaybackItem): void {
    if (this.disposed) return;
    this.items.push(item);
    void this.drain();
  }

  clear(): void {
    for (const item of this.items) {
      item.audioBytes.fill(0);
    }
    this.items.length = 0;
  }

  dispose(): void {
    this.disposed = true;
    this.clear();
  }

  getPendingCount(): number {
    return this.items.length;
  }

  isPlaying(): boolean {
    return this.draining;
  }

  private async drain(): Promise<void> {
    if (this.draining || this.disposed) return;
    this.draining = true;
    try {
      while (this.items.length > 0 && !this.disposed) {
        let droppedHere = 0;
        // Skip older queued clips if lagging > maxLagMs while fresher audio is waiting
        while (this.items.length > 1) {
          const head = this.items[0]!;
          if (this.now() - head.enqueuedAtMs > this.maxLagMs) {
            this.items.shift();
            head.audioBytes.fill(0);
            droppedHere += 1;
          } else {
            break;
          }
        }
        if (droppedHere > 0) {
          this.onCatchingUp?.(droppedHere);
        }

        const next = this.items.shift();
        if (!next || this.disposed) break;

        try {
          await this.playItem(next);
        } finally {
          // Always zero volatile WAV buffer once playback finishes
          next.audioBytes.fill(0);
        }
      }
    } finally {
      this.draining = false;
      this.onIdle?.();
    }
  }
}
