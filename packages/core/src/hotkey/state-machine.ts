import type { HotkeyMode } from "../types/settings.js";

export type HotkeyTransition = "start" | "stop" | "noop";

/**
 * Pure state machine governing Hold-to-Talk and Tap-to-Toggle hotkey transitions.
 * Ignores OS key auto-repeat events while a key is kept held down.
 */
export class HotkeyStateMachine {
  private mode: HotkeyMode;
  private isRecording = false;
  private isKeyHeld = false;

  constructor(initialMode: HotkeyMode = "hold") {
    this.mode = initialMode;
  }

  getState(): { mode: HotkeyMode; isRecording: boolean; isKeyHeld: boolean } {
    return {
      mode: this.mode,
      isRecording: this.isRecording,
      isKeyHeld: this.isKeyHeld,
    };
  }

  setMode(nextMode: HotkeyMode): void {
    this.mode = nextMode;
  }

  handleKeyDown(): HotkeyTransition {
    // Ignore repeated keydown events fired by the OS while the key stays pressed
    if (this.isKeyHeld) {
      return "noop";
    }
    this.isKeyHeld = true;

    if (this.mode === "hold") {
      if (!this.isRecording) {
        this.isRecording = true;
        return "start";
      }
      return "noop";
    }

    // Toggle mode flips recording state on each fresh press
    if (this.isRecording) {
      this.isRecording = false;
      return "stop";
    }

    this.isRecording = true;
    return "start";
  }

  handleKeyUp(): HotkeyTransition {
    this.isKeyHeld = false;

    if (this.mode === "hold" && this.isRecording) {
      this.isRecording = false;
      return "stop";
    }

    return "noop";
  }

  /**
   * Forces recording state directly (for example from a UI button or error recovery)
   * without altering the active hold/toggle mode.
   */
  setRecording(recording: boolean): void {
    this.isRecording = recording;
    this.isKeyHeld = false;
  }

  /**
   * Resets internal state (for example when switching hotkeys or cancelling recording).
   */
  reset(): void {
    this.isRecording = false;
    this.isKeyHeld = false;
  }
}
