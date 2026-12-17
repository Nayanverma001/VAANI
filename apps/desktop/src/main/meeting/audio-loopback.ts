import { createRequire } from "node:module";

interface NativeLoopbackInstance {
  readonly lastError: string | null;
  stop(): void;
  startSystemAudio(callback: (chunk: Buffer) => void, excludeProcessId?: number): void;
}

interface NativeLoopbackModule {
  LoopbackCapture: new () => NativeLoopbackInstance;
}

export interface LoopbackStartResult {
  active: boolean;
  mode: "native-pid-excluded" | "renderer-display-media";
  reason?: string;
}

/**
 * Box-averages interleaved 48 kHz Int16 stereo frames down to 16 kHz Int16 mono PCM,
 * preserving remainder samples cleanly across variable chunk boundaries.
 */
export class Stereo48kToMono16kResampler {
  private readonly residualMono: number[] = [];

  push(stereo48kBytes: Uint8Array): Uint8Array {
    const frameCount = Math.floor(stereo48kBytes.byteLength / 4);
    if (frameCount === 0) return new Uint8Array(0);

    const view = new DataView(
      stereo48kBytes.buffer,
      stereo48kBytes.byteOffset,
      frameCount * 4
    );

    for (let i = 0; i < frameCount; i++) {
      const left = view.getInt16(i * 4, true);
      const right = view.getInt16(i * 4 + 2, true);
      this.residualMono.push((left + right) * 0.5);
    }

    const outSamples = Math.floor(this.residualMono.length / 3);
    if (outSamples === 0) return new Uint8Array(0);

    const out = new Uint8Array(outSamples * 2);
    const outView = new DataView(out.buffer);
    for (let i = 0; i < outSamples; i++) {
      const base = i * 3;
      const avg = Math.round(
        ((this.residualMono[base] ?? 0) +
          (this.residualMono[base + 1] ?? 0) +
          (this.residualMono[base + 2] ?? 0)) /
          3
      );
      const clamped = Math.max(-32768, Math.min(32767, avg));
      outView.setInt16(i * 2, clamped, true);
    }

    this.residualMono.splice(0, outSamples * 3);
    return out;
  }

  reset(): void {
    this.residualMono.length = 0;
  }
}

/**
 * Wraps the MIT `loopback-capture` addon to capture system audio on Windows (`build >= 20348`)
 * and Linux PipeWire while excluding Vaani's own process tree so interpreted TTS playback
 * never feeds back into Meeting STT. Falls back cleanly to Electron display-media loopback.
 */
export class NativeLoopbackAdapter {
  private instance: NativeLoopbackInstance | null = null;
  private readonly resampler = new Stereo48kToMono16kResampler();
  private errorPollTimer: NodeJS.Timeout | null = null;
  private loader: (() => NativeLoopbackModule | undefined) | undefined;

  constructor(loader?: () => NativeLoopbackModule | undefined) {
    this.loader = loader;
  }

  private loadModule(): NativeLoopbackModule | undefined {
    if (this.loader) {
      return this.loader();
    }
    if (process.platform !== "win32" && process.platform !== "linux") {
      return undefined;
    }
    try {
      const require = createRequire(import.meta.url);
      const mod = require("loopback-capture") as {
        default?: NativeLoopbackModule;
        LoopbackCapture?: NativeLoopbackModule["LoopbackCapture"];
      };
      if (mod.LoopbackCapture) {
        return { LoopbackCapture: mod.LoopbackCapture };
      }
      return mod.default;
    } catch {
      return undefined;
    }
  }

  start(params: {
    onMono16kPcm: (bytes: Uint8Array) => void;
    onFailure?: (reason: string) => void;
  }): LoopbackStartResult {
    this.stop();

    const mod = this.loadModule();
    if (!mod) {
      return {
        active: false,
        mode: "renderer-display-media",
        reason: "Native PID-excluding loopback unavailable — using browser loopback fallback.",
      };
    }

    try {
      const cap = new mod.LoopbackCapture();
      this.resampler.reset();
      cap.startSystemAudio((chunk: Buffer) => {
        if (!chunk || chunk.byteLength === 0) return;
        const bytes = this.resampler.push(
          new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength)
        );
        if (bytes.byteLength > 0) {
          params.onMono16kPcm(bytes);
        }
      }, process.pid);

      this.instance = cap;
      this.errorPollTimer = setInterval(() => {
        const err = this.instance?.lastError;
        if (err) {
          this.stop();
          params.onFailure?.(err);
        }
      }, 1500);

      return {
        active: true,
        mode: "native-pid-excluded",
      };
    } catch (error) {
      this.stop();
      return {
        active: false,
        mode: "renderer-display-media",
        reason:
          error instanceof Error
            ? error.message
            : "PID-excluding loopback unavailable on this OS build.",
      };
    }
  }

  stop(): void {
    if (this.errorPollTimer) {
      clearInterval(this.errorPollTimer);
      this.errorPollTimer = null;
    }
    this.resampler.reset();
    if (this.instance) {
      try {
        this.instance.stop();
      } catch {
        // Ignore teardown errors cleanly
      }
      this.instance = null;
    }
  }
}
