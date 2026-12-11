import {
  SAME_AS_SPOKEN_CODE,
  type AppSettings,
  type OutputScript,
  type WritingStyle,
} from "@flow/core";
import type { PillStatus, PillViewState } from "../shared/ipc.js";

export interface PillWindowHost {
  showInactive(): void;
  hide(): void;
  sendState(state: PillViewState): void;
}

const QUICK_LANGUAGE_PRESETS: ReadonlyArray<{
  outputLanguage: string;
  outputScript: OutputScript;
}> = [
  { outputLanguage: "en", outputScript: "native" },
  { outputLanguage: "hi", outputScript: "roman" },
  { outputLanguage: "hi", outputScript: "native" },
  { outputLanguage: "ta", outputScript: "native" },
  { outputLanguage: "mr", outputScript: "native" },
  { outputLanguage: SAME_AS_SPOKEN_CODE, outputScript: "native" },
];

const QUICK_STYLES: readonly WritingStyle[] = [
  "casual",
  "formal",
  "professional",
  "exact",
];

/**
 * Computes the next quick output language/script preset when tapping the pill chip.
 */
export function getNextQuickLanguage(
  settings: Pick<AppSettings, "outputLanguage" | "outputScript">
): { outputLanguage: string; outputScript: OutputScript } {
  const currentIndex = QUICK_LANGUAGE_PRESETS.findIndex(
    (item) =>
      item.outputLanguage === settings.outputLanguage &&
      item.outputScript === settings.outputScript
  );
  const nextIndex = currentIndex >= 0 ? (currentIndex + 1) % QUICK_LANGUAGE_PRESETS.length : 0;
  return QUICK_LANGUAGE_PRESETS[nextIndex]!;
}

/**
 * Computes the next writing style when tapping the style chip on the floating pill.
 */
export function getNextWritingStyle(current: WritingStyle): WritingStyle {
  const index = QUICK_STYLES.indexOf(current);
  const nextIndex = index >= 0 ? (index + 1) % QUICK_STYLES.length : 0;
  return QUICK_STYLES[nextIndex]!;
}

/**
 * Coordinates floating pill visibility, animations, and auto-hide timers
 * without holding Electron BrowserWindow references directly.
 */
export class PillStateController {
  private state: PillViewState;
  private hideTimer: ReturnType<typeof setTimeout> | null = null;
  private windowHideTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    initialSettings: Pick<
      AppSettings,
      "outputLanguage" | "outputScript" | "writingStyle" | "theme"
    >,
    private readonly host: PillWindowHost,
    private readonly durations = {
      doneMs: 1150,
      errorMs: 3600,
      exitAnimationMs: 240,
    }
  ) {
    this.state = {
      status: "idle",
      level: 0,
      outputLanguage: initialSettings.outputLanguage,
      outputScript: initialSettings.outputScript,
      writingStyle: initialSettings.writingStyle,
      theme: initialSettings.theme,
    };
  }

  getState(): PillViewState {
    return this.state;
  }

  syncSettings(
    settings: Pick<
      AppSettings,
      "outputLanguage" | "outputScript" | "writingStyle" | "theme"
    >
  ): void {
    this.state = {
      ...this.state,
      outputLanguage: settings.outputLanguage,
      outputScript: settings.outputScript,
      writingStyle: settings.writingStyle,
      theme: settings.theme,
    };
    this.host.sendState(this.state);
  }

  showListening(): void {
    this.clearTimers();
    this.state = {
      ...this.state,
      status: "listening",
      level: 0,
      message: undefined,
    };
    this.host.showInactive();
    this.host.sendState(this.state);
  }

  showProcessing(): void {
    this.clearTimers();
    this.state = {
      ...this.state,
      status: "processing",
      level: 0,
      message: "Formatting...",
    };
    this.host.showInactive();
    this.host.sendState(this.state);
  }

  showDone(message = "Done"): void {
    this.clearTimers();
    this.state = {
      ...this.state,
      status: "done",
      level: 0,
      message,
    };
    this.host.showInactive();
    this.host.sendState(this.state);

    this.hideTimer = setTimeout(() => {
      this.transitionToIdle();
    }, this.durations.doneMs);
  }

  showError(message: string): void {
    this.clearTimers();
    this.state = {
      ...this.state,
      status: "error",
      level: 0,
      message,
    };
    this.host.showInactive();
    this.host.sendState(this.state);

    this.hideTimer = setTimeout(() => {
      this.transitionToIdle();
    }, this.durations.errorMs);
  }

  setStatus(status: PillStatus, message?: string): void {
    if (status === "idle") {
      this.transitionToIdle();
    } else if (status === "listening") {
      this.showListening();
    } else if (status === "processing") {
      this.showProcessing();
    } else if (status === "done") {
      this.showDone(message);
    } else {
      this.showError(message ?? "Something went wrong.");
    }
  }

  updateAudioLevel(level: number): void {
    if (this.state.status !== "listening") {
      return;
    }
    const clamped = Math.max(0, Math.min(1, Number.isFinite(level) ? level : 0));
    this.state = {
      ...this.state,
      level: clamped,
    };
    this.host.sendState(this.state);
  }

  private transitionToIdle(): void {
    this.clearTimers();
    this.state = {
      ...this.state,
      status: "idle",
      level: 0,
      message: undefined,
    };
    this.host.sendState(this.state);

    // Wait briefly so Motion exit animation plays cleanly before hiding the OS window
    this.windowHideTimer = setTimeout(() => {
      this.windowHideTimer = null;
      if (this.state.status === "idle") {
        this.host.hide();
      }
    }, this.durations.exitAnimationMs);
  }

  private clearTimers(): void {
    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
    if (this.windowHideTimer) {
      clearTimeout(this.windowHideTimer);
      this.windowHideTimer = null;
    }
  }

  dispose(): void {
    this.clearTimers();
  }
}
