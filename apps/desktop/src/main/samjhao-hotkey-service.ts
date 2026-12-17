import type { AppSettings } from "@flow/core";
import type { GlobalHookAdapter, HookModifierFlags } from "./hotkey-service.js";

/**
 * Libuiohook numeric scan codes for modifier and Samjhao combo keys.
 */
export const COMBO_KEYCODES = {
  LeftAlt: 56,
  RightAlt: 3640,
  LeftCtrl: 29,
  RightCtrl: 3613,
  LeftShift: 42,
  RightShift: 54,
  LeftMeta: 3675,
  RightMeta: 3676,
  Q: 16,
  E: 18,
  S: 31,
  F7: 65,
} as const;

export interface ParsedComboSpec {
  hotkey: string;
  triggerKeycode: number;
  requireAlt: boolean;
  requireCtrl: boolean;
  requireShift: boolean;
}

const COMBO_TABLE: Readonly<Record<string, Omit<ParsedComboSpec, "hotkey">>> = {
  "Alt+Q": {
    triggerKeycode: COMBO_KEYCODES.Q,
    requireAlt: true,
    requireCtrl: false,
    requireShift: false,
  },
  "Alt+Shift+E": {
    triggerKeycode: COMBO_KEYCODES.E,
    requireAlt: true,
    requireCtrl: false,
    requireShift: true,
  },
  "Ctrl+Shift+E": {
    triggerKeycode: COMBO_KEYCODES.E,
    requireAlt: false,
    requireCtrl: true,
    requireShift: true,
  },
  "Ctrl+Shift+S": {
    triggerKeycode: COMBO_KEYCODES.S,
    requireAlt: false,
    requireCtrl: true,
    requireShift: true,
  },
  F7: {
    triggerKeycode: COMBO_KEYCODES.F7,
    requireAlt: false,
    requireCtrl: false,
    requireShift: false,
  },
};

export function parseSamjhaoHotkey(hotkey: string): ParsedComboSpec | undefined {
  const entry = COMBO_TABLE[hotkey.trim()];
  if (!entry) return undefined;
  return { hotkey: hotkey.trim(), ...entry };
}

/**
 * Returns a human hint when the user's chosen dictation key can overlap with Samjhao's Alt+Q/Alt+Shift+E combo.
 */
export function detectSamjhaoHotkeyConflict(
  dictationHotkey: string,
  samjhaoHotkey: string
): string | undefined {
  const parsed = parseSamjhaoHotkey(samjhaoHotkey);
  if (!parsed) return `Unsupported Samjhao shortcut "${samjhaoHotkey}".`;
  if (dictationHotkey === "AnyAlt" && parsed.requireAlt) {
    return `"${samjhaoHotkey}" shares Alt with AnyAlt dictation. Switch dictation to RightAlt or Samjhao to Ctrl+Shift+E to avoid starting dictation while triggering Samjhao.`;
  }
  if (dictationHotkey === "LeftAlt" && parsed.requireAlt) {
    return `"${samjhaoHotkey}" overlaps with LeftAlt dictation. Choose RightAlt for dictation or Ctrl+Shift+E for Samjhao.`;
  }
  return undefined;
}

export interface SamjhaoTriggerEvent {
  hotkey: string;
  waitForModifiersReleased: (timeoutMs?: number) => Promise<void>;
}

/**
 * Listens for the configured Samjhao combo hotkey on the shared OS hook without disrupting
 * single-key push-to-talk dictation hooks.
 */
export class SamjhaoHotkeyService {
  private readonly pressedKeys = new Set<number>();
  private readonly releaseWaiters = new Set<() => void>();
  private enabled: boolean;
  private spec: ParsedComboSpec | undefined;
  private triggerLatched = false;
  private started = false;
  private conflictWarning: string | undefined;

  constructor(
    initialSettings: Pick<AppSettings, "samjhaoEnabled" | "samjhaoHotkey" | "hotkey">,
    private readonly hook: GlobalHookAdapter,
    private readonly callbacks: {
      isAccessibilityTrusted?: () => boolean;
      getLiveModifiers?: () => HookModifierFlags;
      onTrigger: (event: SamjhaoTriggerEvent) => void;
    }
  ) {
    this.enabled = initialSettings.samjhaoEnabled;
    this.spec = parseSamjhaoHotkey(initialSettings.samjhaoHotkey);
    this.conflictWarning = detectSamjhaoHotkeyConflict(
      initialSettings.hotkey,
      initialSettings.samjhaoHotkey
    );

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

    const resolveModifiersState = (flags?: HookModifierFlags): HookModifierFlags => {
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
      const state = resolveModifiersState(modifiers);

      if (!this.enabled || !this.spec) {
        return;
      }

      if (keycode !== this.spec.triggerKeycode || this.triggerLatched) {
        return;
      }

      if (
        state.alt === this.spec.requireAlt &&
        state.ctrl === this.spec.requireCtrl &&
        state.shift === this.spec.requireShift &&
        !state.meta
      ) {
        this.triggerLatched = true;
        const hotkey = this.spec.hotkey;
        this.callbacks.onTrigger({
          hotkey,
          waitForModifiersReleased: (timeoutMs) =>
            this.waitForModifiersReleased(timeoutMs),
        });
      }
    });

    this.hook.onKeyUp((keycode, modifiers) => {
      this.pressedKeys.delete(keycode);
      reconcileFlags(modifiers);
      if (this.spec && keycode === this.spec.triggerKeycode) {
        this.triggerLatched = false;
      }
      if (!this.hasHeldModifiers() && this.releaseWaiters.size > 0) {
        const snapshot = [...this.releaseWaiters];
        this.releaseWaiters.clear();
        for (const resolve of snapshot) {
          resolve();
        }
      }
    });
  }

  private hasHeldModifiers(): boolean {
    const live = this.callbacks.getLiveModifiers?.();
    if (live) {
      if (!live.alt && !live.ctrl && !live.shift && !live.meta) {
        return false;
      }
      return true;
    }

    return (
      this.pressedKeys.has(COMBO_KEYCODES.LeftAlt) ||
      this.pressedKeys.has(COMBO_KEYCODES.RightAlt) ||
      this.pressedKeys.has(COMBO_KEYCODES.LeftCtrl) ||
      this.pressedKeys.has(COMBO_KEYCODES.RightCtrl) ||
      this.pressedKeys.has(COMBO_KEYCODES.LeftShift) ||
      this.pressedKeys.has(COMBO_KEYCODES.RightShift) ||
      this.pressedKeys.has(COMBO_KEYCODES.LeftMeta) ||
      this.pressedKeys.has(COMBO_KEYCODES.RightMeta)
    );
  }

  /**
   * Returns any modifier keycodes currently held so a copy operation can release
   * lingering user-held Alt/Shift keys rather than accidentally firing Ctrl+Alt+C.
   */
  getHeldModifierKeycodes(): number[] {
    const live = this.callbacks.getLiveModifiers?.();
    if (live) {
      const codes: number[] = [];
      if (live.alt) {
        const hadLeft = this.pressedKeys.has(COMBO_KEYCODES.LeftAlt);
        const hadRight = this.pressedKeys.has(COMBO_KEYCODES.RightAlt);
        if (hadLeft) codes.push(COMBO_KEYCODES.LeftAlt);
        if (hadRight) codes.push(COMBO_KEYCODES.RightAlt);
        if (!hadLeft && !hadRight) {
          codes.push(COMBO_KEYCODES.LeftAlt, COMBO_KEYCODES.RightAlt);
        }
      }
      if (live.ctrl) {
        const hadLeft = this.pressedKeys.has(COMBO_KEYCODES.LeftCtrl);
        const hadRight = this.pressedKeys.has(COMBO_KEYCODES.RightCtrl);
        if (hadLeft) codes.push(COMBO_KEYCODES.LeftCtrl);
        if (hadRight) codes.push(COMBO_KEYCODES.RightCtrl);
        if (!hadLeft && !hadRight) {
          codes.push(COMBO_KEYCODES.LeftCtrl, COMBO_KEYCODES.RightCtrl);
        }
      }
      if (live.shift) {
        const hadLeft = this.pressedKeys.has(COMBO_KEYCODES.LeftShift);
        const hadRight = this.pressedKeys.has(COMBO_KEYCODES.RightShift);
        if (hadLeft) codes.push(COMBO_KEYCODES.LeftShift);
        if (hadRight) codes.push(COMBO_KEYCODES.RightShift);
        if (!hadLeft && !hadRight) {
          codes.push(COMBO_KEYCODES.LeftShift, COMBO_KEYCODES.RightShift);
        }
      }
      if (live.meta) {
        codes.push(COMBO_KEYCODES.LeftMeta, COMBO_KEYCODES.RightMeta);
      }
      return codes;
    }

    const fallback: number[] = [];
    for (const code of [
      COMBO_KEYCODES.LeftAlt,
      COMBO_KEYCODES.RightAlt,
      COMBO_KEYCODES.LeftCtrl,
      COMBO_KEYCODES.RightCtrl,
      COMBO_KEYCODES.LeftShift,
      COMBO_KEYCODES.RightShift,
      COMBO_KEYCODES.LeftMeta,
      COMBO_KEYCODES.RightMeta,
    ]) {
      if (this.pressedKeys.has(code)) {
        fallback.push(code);
      }
    }
    return fallback;
  }

  waitForModifiersReleased(timeoutMs = 800): Promise<void> {
    if (!this.hasHeldModifiers() || timeoutMs <= 0) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      let timer: ReturnType<typeof setTimeout> | null = null;
      let pollTimer: ReturnType<typeof setInterval> | null = null;
      const done = (): void => {
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
        if (pollTimer) {
          clearInterval(pollTimer);
          pollTimer = null;
        }
        this.releaseWaiters.delete(done);
        resolve();
      };
      this.releaseWaiters.add(done);
      if (this.callbacks.getLiveModifiers) {
        pollTimer = setInterval(() => {
          if (!this.hasHeldModifiers()) {
            done();
          }
        }, 20);
      }
      timer = setTimeout(done, timeoutMs);
    });
  }

  start(): boolean {
    const trusted = this.callbacks.isAccessibilityTrusted
      ? this.callbacks.isAccessibilityTrusted()
      : true;
    if (!trusted) {
      return false;
    }
    if (!this.started) {
      this.hook.start();
      this.started = true;
    }
    return true;
  }

  applySettings(
    settings: Pick<AppSettings, "samjhaoEnabled" | "samjhaoHotkey" | "hotkey">
  ): void {
    this.enabled = settings.samjhaoEnabled;
    this.spec = parseSamjhaoHotkey(settings.samjhaoHotkey);
    this.triggerLatched = false;
    this.conflictWarning = detectSamjhaoHotkeyConflict(
      settings.hotkey,
      settings.samjhaoHotkey
    );
  }

  getConflictWarning(): string | undefined {
    return this.conflictWarning;
  }

  stop(): void {
    this.pressedKeys.clear();
    this.triggerLatched = false;
    const waiters = [...this.releaseWaiters];
    this.releaseWaiters.clear();
    for (const resolve of waiters) {
      resolve();
    }
    if (this.started) {
      this.hook.stop();
      this.started = false;
    }
  }
}
