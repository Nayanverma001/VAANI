import {
  isAppBlockedForAutocorrect,
  resolveAutocorrectWord,
  type ActiveWindowInfo,
  type AppSettings,
  type DictionaryEntry,
} from "@flow/core";
import type { GlobalHookAdapter, HookModifierFlags } from "./hotkey-service.js";
import type { KeyboardAdapter } from "./inserter-service.js";

/**
 * Libuiohook scan codes for ASCII letters, apostrophe, and word delimiters.
 */
export const KEYCODE_TO_CHAR: Readonly<Record<number, string>> = {
  16: "q", 17: "w", 18: "e", 19: "r", 20: "t",
  21: "y", 22: "u", 23: "i", 24: "o", 25: "p",
  30: "a", 31: "s", 32: "d", 33: "f", 34: "g",
  35: "h", 36: "j", 37: "k", 38: "l",
  44: "z", 45: "x", 46: "c", 47: "v", 48: "b",
  49: "n", 50: "m",
  40: "'",
};

const CHAR_TO_KEYCODE = new Map<string, number>(
  Object.entries(KEYCODE_TO_CHAR).map(([code, ch]) => [ch, Number(code)])
);

export const AUTOCORRECT_KEYS = {
  Escape: 1,
  Backspace: 14,
  Tab: 15,
  Enter: 28,
  ShiftLeft: 42,
  ShiftRight: 54,
  Comma: 51,
  Period: 52,
  Slash: 53,
  Space: 57,
  One: 2,
} as const;

const DELIMITER_KEYCODES: ReadonlySet<number> = new Set([
  AUTOCORRECT_KEYS.Space,
  AUTOCORRECT_KEYS.Comma,
  AUTOCORRECT_KEYS.Period,
]);

const CLEAR_BUFFER_KEYCODES: ReadonlySet<number> = new Set([
  AUTOCORRECT_KEYS.Escape,
  AUTOCORRECT_KEYS.Tab,
  AUTOCORRECT_KEYS.Enter,
  AUTOCORRECT_KEYS.Slash,
]);

interface PendingUndo {
  original: string;
  replacement: string;
  expiresAtMs: number;
}

export interface AutocorrectStats {
  enabled: boolean;
  fixedCount: number;
  pausedForApp?: string;
}

export interface AutocorrectServiceDeps {
  getDictionary: () => readonly DictionaryEntry[];
  getActiveWindow: () => Promise<ActiveWindowInfo | undefined>;
  keyboard: KeyboardAdapter;
  onStatsChanged?: (stats: AutocorrectStats) => void;
  now?: () => number;
}

/**
 * Local, zero-hotkey, RAM-only single-word autocorrect service:
 * - Synchronous cached blocklist check prevents race conditions where fast typing after Space
 *   could cause Backspace to erase the first letter of the next word.
 * - Buffers AT MOST the current single word (<= 32 chars). Zero disk logs, zero network, zero clipboard.
 * - Auto-skips terminals, IDEs, and password managers via blocklist.
 * - Supports instant `Backspace` undo right after a replacement.
 */
export class AutocorrectService {
  private enabled: boolean;
  private fixContractions: boolean;
  private blockedApps: string[];
  private buffer = "";
  private previousWord = "";
  private pendingUndo: PendingUndo | null = null;
  private injecting = false;
  private fixedCount = 0;
  private pausedForApp: string | undefined;
  private started = false;
  private lastWindowCheckAtMs = 0;
  private lastKnownBlocked = false;
  private windowPollTimer: NodeJS.Timeout | null = null;
  private guardTimer: NodeJS.Timeout | null = null;
  private readonly now: () => number;

  constructor(
    initialSettings: Pick<
      AppSettings,
      "autocorrectEnabled" | "autocorrectFixContractions" | "autocorrectBlockedApps"
    >,
    private readonly hook: GlobalHookAdapter,
    private readonly deps: AutocorrectServiceDeps
  ) {
    this.enabled = initialSettings.autocorrectEnabled;
    this.fixContractions = initialSettings.autocorrectFixContractions;
    this.blockedApps = [...initialSettings.autocorrectBlockedApps];
    this.now = deps.now ?? (() => Date.now());

    this.hook.onKeyDown((keycode, modifiers) => {
      if (!this.enabled || this.injecting) return;
      this.handleKeyDown(keycode, modifiers);
    });
  }

  start(): void {
    if (this.started) return;
    this.hook.start();
    this.started = true;
    this.refreshBlockedWindowInBackground(true);
    this.windowPollTimer = setInterval(() => {
      if (this.enabled) {
        this.refreshBlockedWindowInBackground(false);
      }
    }, 350);
    this.windowPollTimer.unref?.();
  }

  stop(): void {
    if (this.windowPollTimer) {
      clearInterval(this.windowPollTimer);
      this.windowPollTimer = null;
    }
    if (this.guardTimer) {
      clearTimeout(this.guardTimer);
      this.guardTimer = null;
    }
    this.resetBuffer();
    this.pendingUndo = null;
    this.injecting = false;
    if (this.started) {
      this.hook.stop();
      this.started = false;
    }
  }

  applySettings(
    next: Pick<
      AppSettings,
      "autocorrectEnabled" | "autocorrectFixContractions" | "autocorrectBlockedApps"
    >
  ): void {
    this.enabled = next.autocorrectEnabled;
    this.fixContractions = next.autocorrectFixContractions;
    this.blockedApps = [...next.autocorrectBlockedApps];
    if (!this.enabled) {
      this.resetBuffer();
      this.pendingUndo = null;
      this.pausedForApp = undefined;
      this.lastKnownBlocked = false;
    } else {
      this.refreshBlockedWindowInBackground(true);
    }
    this.emitStats();
  }

  getStats(): AutocorrectStats {
    return {
      enabled: this.enabled,
      fixedCount: this.fixedCount,
      ...(this.pausedForApp ? { pausedForApp: this.pausedForApp } : {}),
    };
  }

  resetBuffer(): void {
    this.buffer = "";
  }

  private emitStats(): void {
    this.deps.onStatsChanged?.(this.getStats());
  }

  private refreshBlockedWindowInBackground(force: boolean): void {
    const t = this.now();
    if (!force && t - this.lastWindowCheckAtMs < 300) {
      return;
    }
    this.lastWindowCheckAtMs = t;
    void this.deps
      .getActiveWindow()
      .then((win) => {
        const blocked = isAppBlockedForAutocorrect(win?.appName, this.blockedApps);
        this.lastKnownBlocked = blocked;
        const nextPaused = blocked ? win?.appName : undefined;
        if (nextPaused !== this.pausedForApp) {
          this.pausedForApp = nextPaused;
          this.emitStats();
        }
      })
      .catch(() => {
        this.lastKnownBlocked = false;
      });
  }

  private handleKeyDown(keycode: number, modifiers?: HookModifierFlags): void {
    if (modifiers?.ctrl || modifiers?.alt || modifiers?.meta) {
      this.resetBuffer();
      this.pendingUndo = null;
      return;
    }

    if (CLEAR_BUFFER_KEYCODES.has(keycode)) {
      this.resetBuffer();
      this.previousWord = "";
      this.pendingUndo = null;
      return;
    }

    if (keycode === AUTOCORRECT_KEYS.Backspace) {
      if (this.buffer.length > 0) {
        this.buffer = this.buffer.slice(0, -1);
        this.pendingUndo = null;
        return;
      }
      if (this.pendingUndo && this.now() <= this.pendingUndo.expiresAtMs) {
        const undo = this.pendingUndo;
        this.pendingUndo = null;
        this.performUndoSync(undo);
        return;
      }
      this.pendingUndo = null;
      return;
    }

    const baseChar = KEYCODE_TO_CHAR[keycode];
    if (baseChar) {
      this.pendingUndo = null;
      if (this.buffer.length >= 32) {
        this.buffer = "!".repeat(33);
        return;
      }
      if (baseChar === "'" && modifiers?.shift) {
        this.resetBuffer();
        return;
      }
      const ch = modifiers?.shift ? baseChar.toUpperCase() : baseChar;
      this.buffer += ch;
      return;
    }

    const isShiftedDelim =
      Boolean(modifiers?.shift) &&
      (keycode === AUTOCORRECT_KEYS.One || keycode === AUTOCORRECT_KEYS.Slash);

    if (DELIMITER_KEYCODES.has(keycode) || isShiftedDelim) {
      const candidate = this.buffer;
      const prev = this.previousWord;
      this.buffer = "";

      if (!candidate || candidate.length > 32 || candidate.startsWith("!")) {
        this.previousWord = "";
        return;
      }

      if (this.lastKnownBlocked) {
        this.previousWord = candidate;
        return;
      }

      const delimChar =
        keycode === AUTOCORRECT_KEYS.Space
          ? " "
          : keycode === AUTOCORRECT_KEYS.Comma
            ? ","
            : keycode === AUTOCORRECT_KEYS.Period
              ? "."
              : keycode === AUTOCORRECT_KEYS.One
                ? "!"
                : "?";

      const result = resolveAutocorrectWord(candidate, {
        fixContractions: this.fixContractions,
        dictionary: this.deps.getDictionary(),
        previousWord: prev,
      });

      this.previousWord = result ? result.replacement : candidate;

      if (!result) {
        return;
      }

      this.performReplacementSync(result.original, result.replacement, delimChar);
      return;
    }

    if (
      keycode === AUTOCORRECT_KEYS.ShiftLeft ||
      keycode === AUTOCORRECT_KEYS.ShiftRight
    ) {
      return;
    }

    this.resetBuffer();
    this.pendingUndo = null;
  }

  private armEchoGuard(keyCount: number): void {
    this.injecting = true;
    if (this.guardTimer) clearTimeout(this.guardTimer);
    const delayMs = Math.max(55, keyCount * 8);
    this.guardTimer = setTimeout(() => {
      this.injecting = false;
      this.guardTimer = null;
    }, delayMs);
    this.guardTimer.unref?.();
  }

  private performReplacementSync(
    original: string,
    replacement: string,
    delimiter: string
  ): void {
    const eraseCount = original.length + 1;
    this.armEchoGuard(eraseCount + replacement.length + 1);
    try {
      for (let i = 0; i < eraseCount; i++) {
        this.deps.keyboard.keyTap(AUTOCORRECT_KEYS.Backspace);
      }
      this.typeAsciiString(replacement + delimiter);

      this.pendingUndo = {
        original,
        replacement,
        expiresAtMs: this.now() + 8_000,
      };
      this.fixedCount += 1;
      this.emitStats();
    } catch {
      this.injecting = false;
    }
  }

  private performUndoSync(undo: PendingUndo): void {
    this.armEchoGuard(undo.replacement.length + undo.original.length);
    try {
      for (let i = 0; i < undo.replacement.length; i++) {
        this.deps.keyboard.keyTap(AUTOCORRECT_KEYS.Backspace);
      }
      this.typeAsciiString(undo.original);
      this.fixedCount = Math.max(0, this.fixedCount - 1);
      this.emitStats();
    } catch {
      this.injecting = false;
    }
  }

  private typeAsciiString(text: string): void {
    for (let i = 0; i < text.length; i++) {
      const ch = text[i]!;
      if (ch === " ") {
        this.deps.keyboard.keyTap(AUTOCORRECT_KEYS.Space);
      } else if (ch === ",") {
        this.deps.keyboard.keyTap(AUTOCORRECT_KEYS.Comma);
      } else if (ch === ".") {
        this.deps.keyboard.keyTap(AUTOCORRECT_KEYS.Period);
      } else if (ch === "'") {
        this.deps.keyboard.keyTap(40);
      } else if (ch === "!") {
        this.deps.keyboard.keyTap(AUTOCORRECT_KEYS.One, [AUTOCORRECT_KEYS.ShiftLeft]);
      } else if (ch === "?") {
        this.deps.keyboard.keyTap(AUTOCORRECT_KEYS.Slash, [AUTOCORRECT_KEYS.ShiftLeft]);
      } else {
        const lower = ch.toLowerCase();
        const code = CHAR_TO_KEYCODE.get(lower);
        if (code !== undefined) {
          if (ch !== lower) {
            this.deps.keyboard.keyTap(code, [AUTOCORRECT_KEYS.ShiftLeft]);
          } else {
            this.deps.keyboard.keyTap(code);
          }
        }
      }
    }
  }
}
