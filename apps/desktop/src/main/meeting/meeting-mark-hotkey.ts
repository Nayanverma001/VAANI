import type { AppSettings } from "@flow/core";
import type { GlobalHookAdapter, HookModifierFlags } from "../hotkey-service.js";
import { COMBO_KEYCODES, type ParsedComboSpec } from "../samjhao-hotkey-service.js";

const MEETING_MARK_M_KEYCODE = 50;
const MEETING_MARK_F6_KEYCODE = 64;

const MEETING_MARK_TABLE: Readonly<Record<string, Omit<ParsedComboSpec, "hotkey">>> = {
  "Alt+M": {
    triggerKeycode: MEETING_MARK_M_KEYCODE,
    requireAlt: true,
    requireCtrl: false,
    requireShift: false,
  },
  "Ctrl+Shift+M": {
    triggerKeycode: MEETING_MARK_M_KEYCODE,
    requireAlt: false,
    requireCtrl: true,
    requireShift: true,
  },
  F6: {
    triggerKeycode: MEETING_MARK_F6_KEYCODE,
    requireAlt: false,
    requireCtrl: false,
    requireShift: false,
  },
};

export function parseMeetingMarkHotkey(hotkey: string): ParsedComboSpec | undefined {
  const trimmed = hotkey.trim();
  const spec = MEETING_MARK_TABLE[trimmed];
  return spec ? { hotkey: trimmed, ...spec } : undefined;
}

/**
 * Listens globally on the shared hook for `meetingMarkHotkey` (`Alt+M` default)
 * ONLY while a meeting is active, toggling Important on the latest transcript phrase.
 */
export class MeetingMarkHotkeyService {
  private readonly pressedKeys = new Set<number>();
  private spec: ParsedComboSpec | undefined;
  private triggerLatched = false;
  private started = false;

  constructor(
    initialSettings: Pick<AppSettings, "meetingMarkHotkey">,
    private readonly hook: GlobalHookAdapter,
    private readonly callbacks: {
      isMeetingActive: () => boolean;
      getLiveModifiers?: () => HookModifierFlags;
      onMarkTriggered: () => void;
    }
  ) {
    this.spec = parseMeetingMarkHotkey(initialSettings.meetingMarkHotkey);

    const reconcileFlags = (flags?: HookModifierFlags): void => {
      if (!flags) return;
      if (!flags.alt) {
        this.pressedKeys.delete(COMBO_KEYCODES.LeftAlt);
        this.pressedKeys.delete(COMBO_KEYCODES.RightAlt);
      }
      if (!flags.ctrl) {
        this.pressedKeys.delete(COMBO_KEYCODES.LeftCtrl);
        this.pressedKeys.delete(COMBO_KEYCODES.RightCtrl);
      }
      if (!flags.shift) {
        this.pressedKeys.delete(COMBO_KEYCODES.LeftShift);
        this.pressedKeys.delete(COMBO_KEYCODES.RightShift);
      }
      if (!flags.meta) {
        this.pressedKeys.delete(COMBO_KEYCODES.LeftMeta);
        this.pressedKeys.delete(COMBO_KEYCODES.RightMeta);
      }
    };

    const resolveModifiers = (flags?: HookModifierFlags): HookModifierFlags => {
      const live = this.callbacks.getLiveModifiers?.();
      if (live) {
        reconcileFlags(live);
        return live;
      }
      reconcileFlags(flags);
      return {
        alt:
          Boolean(flags?.alt) ||
          this.pressedKeys.has(COMBO_KEYCODES.LeftAlt) ||
          this.pressedKeys.has(COMBO_KEYCODES.RightAlt),
        ctrl:
          Boolean(flags?.ctrl) ||
          this.pressedKeys.has(COMBO_KEYCODES.LeftCtrl) ||
          this.pressedKeys.has(COMBO_KEYCODES.RightCtrl),
        shift:
          Boolean(flags?.shift) ||
          this.pressedKeys.has(COMBO_KEYCODES.LeftShift) ||
          this.pressedKeys.has(COMBO_KEYCODES.RightShift),
        meta:
          Boolean(flags?.meta) ||
          this.pressedKeys.has(COMBO_KEYCODES.LeftMeta) ||
          this.pressedKeys.has(COMBO_KEYCODES.RightMeta),
      };
    };

    this.hook.onKeyDown((keycode, modifiers) => {
      this.pressedKeys.add(keycode);
      const state = resolveModifiers(modifiers);
      if (!this.spec || !this.callbacks.isMeetingActive()) return;
      if (keycode !== this.spec.triggerKeycode || this.triggerLatched) return;

      if (
        state.alt === this.spec.requireAlt &&
        state.ctrl === this.spec.requireCtrl &&
        state.shift === this.spec.requireShift &&
        !state.meta
      ) {
        this.triggerLatched = true;
        this.callbacks.onMarkTriggered();
      }
    });

    this.hook.onKeyUp((keycode, modifiers) => {
      this.pressedKeys.delete(keycode);
      reconcileFlags(modifiers);
      if (this.spec && keycode === this.spec.triggerKeycode) {
        this.triggerLatched = false;
      }
    });
  }

  start(): void {
    if (this.started) return;
    try {
      this.hook.start();
      this.started = true;
    } catch {
      // Non-fatal if hook already active or unavailable
    }
  }

  applySettings(settings: Pick<AppSettings, "meetingMarkHotkey">): void {
    this.spec = parseMeetingMarkHotkey(settings.meetingMarkHotkey);
    this.triggerLatched = false;
  }

  stop(): void {
    if (!this.started) return;
    try {
      this.hook.stop();
    } catch {
      // Ignore cleanup errors
    }
    this.started = false;
    this.pressedKeys.clear();
    this.triggerLatched = false;
  }
}
