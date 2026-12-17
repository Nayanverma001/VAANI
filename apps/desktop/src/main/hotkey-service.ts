import { HotkeyStateMachine, type AppSettings, type HotkeyMode } from "@flow/core";
import {
  SUPPORTED_HOTKEY_OPTIONS,
  type HotkeyStatus,
  type RecordingCommand,
} from "../shared/ipc.js";

/**
 * Numeric libuiohook scan codes (matching UiohookKey constants in uiohook-napi)
 * kept pure here so HotkeyService can be unit-tested without native binaries.
 */
export const HOTKEY_KEYCODES: Readonly<Record<string, number>> = {
  RightAlt: 3640,
  LeftAlt: 56,
  RightCtrl: 3613,
  F8: 66,
  F9: 67,
  F10: 68,
  CapsLock: 58,
};

export { SUPPORTED_HOTKEY_OPTIONS };

export function resolveHotkeyCodes(hotkeyName: string): number[] {
  if (hotkeyName === "AnyAlt") {
    return [HOTKEY_KEYCODES["RightAlt"]!, HOTKEY_KEYCODES["LeftAlt"]!];
  }
  const single = HOTKEY_KEYCODES[hotkeyName];
  return single !== undefined ? [single] : [];
}

export function resolveHotkeyCode(hotkeyName: string): number | undefined {
  return resolveHotkeyCodes(hotkeyName)[0];
}

export interface HookModifierFlags {
  alt: boolean;
  ctrl: boolean;
  shift: boolean;
  meta: boolean;
}

export interface GlobalHookAdapter {
  onKeyDown(listener: (keycode: number, modifiers?: HookModifierFlags) => void): void;
  onKeyUp(listener: (keycode: number, modifiers?: HookModifierFlags) => void): void;
  start(): void;
  stop(): void;
}

export interface HotkeyServiceCallbacks {
  isAccessibilityTrusted?: () => boolean;
  onRecordingCommand(command: RecordingCommand): void;
  onStatusChanged?(status: HotkeyStatus): void;
}

/**
 * Connects global OS key events to HotkeyStateMachine and emits clean start/stop recording commands.
 */
export class HotkeyService {
  private readonly machine: HotkeyStateMachine;
  private targetHotkey: string;
  private targetKeycodes: Set<number>;
  private activeKeycode: number | null = null;
  private started = false;
  private status: HotkeyStatus;

  constructor(
    initialSettings: Pick<AppSettings, "hotkey" | "hotkeyMode">,
    private readonly hook: GlobalHookAdapter,
    private readonly callbacks: HotkeyServiceCallbacks
  ) {
    this.machine = new HotkeyStateMachine(initialSettings.hotkeyMode);
    this.targetHotkey = initialSettings.hotkey;
    this.targetKeycodes = new Set(resolveHotkeyCodes(initialSettings.hotkey));
    this.status = {
      active: false,
      hotkey: initialSettings.hotkey,
      mode: initialSettings.hotkeyMode,
      accessibilityRequired: false,
      capsLockWarning: initialSettings.hotkey === "CapsLock",
    };

    this.hook.onKeyDown((keycode) => {
      if (!this.targetKeycodes.has(keycode)) {
        return;
      }
      if (this.activeKeycode !== null && this.activeKeycode !== keycode) {
        return;
      }
      this.activeKeycode = keycode;
      const action = this.machine.handleKeyDown();
      if (action === "start" || action === "stop") {
        this.callbacks.onRecordingCommand({ action, source: "hotkey" });
      }
    });

    this.hook.onKeyUp((keycode) => {
      if (!this.targetKeycodes.has(keycode)) {
        return;
      }
      if (this.activeKeycode !== null && this.activeKeycode !== keycode) {
        return;
      }
      this.activeKeycode = null;
      const action = this.machine.handleKeyUp();
      if (action === "stop") {
        this.callbacks.onRecordingCommand({ action: "stop", source: "hotkey" });
      }
    });
  }

  start(): HotkeyStatus {
    const trusted = this.callbacks.isAccessibilityTrusted
      ? this.callbacks.isAccessibilityTrusted()
      : true;

    if (!trusted) {
      this.status = {
        active: false,
        hotkey: this.targetHotkey,
        mode: this.machine.getState().mode,
        accessibilityRequired: true,
        capsLockWarning: this.targetHotkey === "CapsLock",
        error: "Grant Accessibility permission in System Settings to enable global hotkeys.",
      };
      this.callbacks.onStatusChanged?.(this.status);
      return this.status;
    }

    if (this.targetKeycodes.size === 0) {
      this.status = {
        active: false,
        hotkey: this.targetHotkey,
        mode: this.machine.getState().mode,
        accessibilityRequired: false,
        capsLockWarning: false,
        error: `Unsupported hotkey "${this.targetHotkey}". Choose RightAlt or AnyAlt.`,
      };
      this.callbacks.onStatusChanged?.(this.status);
      return this.status;
    }

    if (!this.started) {
      try {
        this.hook.start();
        this.started = true;
      } catch (error) {
        this.status = {
          active: false,
          hotkey: this.targetHotkey,
          mode: this.machine.getState().mode,
          accessibilityRequired: false,
          capsLockWarning: this.targetHotkey === "CapsLock",
          error: error instanceof Error ? error.message : "Could not start global hotkey listener.",
        };
        this.callbacks.onStatusChanged?.(this.status);
        return this.status;
      }
    }

    this.status = {
      active: true,
      hotkey: this.targetHotkey,
      mode: this.machine.getState().mode,
      accessibilityRequired: false,
      capsLockWarning: this.targetHotkey === "CapsLock",
    };
    this.callbacks.onStatusChanged?.(this.status);
    return this.status;
  }

  applySettings(settings: Pick<AppSettings, "hotkey" | "hotkeyMode">): HotkeyStatus {
    const keyChanged = settings.hotkey !== this.targetHotkey;
    const modeChanged = settings.hotkeyMode !== this.machine.getState().mode;

    if (keyChanged || modeChanged) {
      if (this.machine.getState().isRecording) {
        this.callbacks.onRecordingCommand({ action: "stop", source: "manual" });
      }
      this.machine.reset();
    }

    this.targetHotkey = settings.hotkey;
    this.targetKeycodes = new Set(resolveHotkeyCodes(settings.hotkey));
    this.activeKeycode = null;
    this.machine.setMode(settings.hotkeyMode as HotkeyMode);

    if (this.started) {
      this.status = {
        active: this.targetKeycodes.size > 0,
        hotkey: this.targetHotkey,
        mode: settings.hotkeyMode,
        accessibilityRequired: false,
        capsLockWarning: this.targetHotkey === "CapsLock",
        error:
          this.targetKeycodes.size === 0
            ? `Unsupported hotkey "${this.targetHotkey}". Choose RightAlt or AnyAlt.`
            : undefined,
      };
      this.callbacks.onStatusChanged?.(this.status);
      return this.status;
    }

    return this.start();
  }

  toggleManualRecording(): void {
    const isCurrentlyRecording = this.machine.getState().isRecording;
    if (isCurrentlyRecording) {
      this.machine.setRecording(false);
      this.callbacks.onRecordingCommand({ action: "stop", source: "manual" });
      return;
    }

    this.machine.setRecording(true);
    this.callbacks.onRecordingCommand({ action: "start", source: "manual" });
  }

  syncExternalRecordingState(isRecording: boolean, activeMode: HotkeyMode): void {
    this.machine.setMode(activeMode);
    this.machine.setRecording(isRecording);
  }

  getStatus(): HotkeyStatus {
    return this.status;
  }

  stop(): void {
    this.machine.reset();
    if (this.started) {
      this.hook.stop();
      this.started = false;
    }
  }
}
