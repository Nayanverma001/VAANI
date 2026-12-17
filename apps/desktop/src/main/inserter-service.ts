export interface ClipboardSnapshot {
  text: string;
  hasRichData: boolean;
  rawItems?: unknown[];
}

export interface AppPasteTimings {
  settleMs: number;
  restoreMs: number;
}

const DEFAULT_PASTE_TIMINGS: AppPasteTimings = {
  settleMs: 65,
  restoreMs: 420,
};

const SLOW_RICH_APP_PATTERN =
  /\b(winword|word|excel|powerpnt|outlook|whatsapp|teams|slack|discord|chrome|msedge|edge|firefox|gmail|docs|notion|obsidian|code)\b/i;

/**
 * Returns conservative clipboard settle and restore timings for slow, Office, browser,
 * or Electron apps that read the system clipboard slightly after Ctrl+V / Cmd+V arrives.
 */
export function resolveAppPasteTimings(
  targetApp?: string,
  baseTimings: AppPasteTimings = DEFAULT_PASTE_TIMINGS
): AppPasteTimings {
  if (!targetApp) {
    return baseTimings;
  }

  if (SLOW_RICH_APP_PATTERN.test(targetApp)) {
    return {
      settleMs: Math.max(baseTimings.settleMs, 80),
      restoreMs: Math.max(baseTimings.restoreMs, 580),
    };
  }

  return baseTimings;
}

export interface ClipboardAdapter {
  capture(): Promise<ClipboardSnapshot>;
  writeText(text: string): Promise<void>;
  readText(): Promise<string>;
  restore(snapshot: ClipboardSnapshot): Promise<void>;
}

export interface KeyboardAdapter {
  keyTap(keycode: number, modifiers?: number[]): void;
  tapCombo?(keycode: number, modifiers?: number[]): Promise<void>;
  releaseModifiers?(keycodes: number[]): void;
}

export interface InsertTextResult {
  ok: boolean;
  method: "clipboard-paste" | "typed-fallback" | "failed";
  error?: string;
}

export interface UndoResult {
  ok: boolean;
  reason?: string;
  undoneText?: string;
}

// libuiohook numeric scan codes (matching UiohookKey in uiohook-napi)
const KEY = {
  Backspace: 14,
  Enter: 28,
  Space: 57,
  Shift: 42,
  Ctrl: 29,
  Meta: 3675,
  V: 47,
  Z: 44,
} as const;

const ASCII_KEYMAP: Readonly<Record<string, { code: number; shift?: boolean }>> = {
  a: { code: 30 }, b: { code: 48 }, c: { code: 46 }, d: { code: 32 }, e: { code: 18 },
  f: { code: 33 }, g: { code: 34 }, h: { code: 35 }, i: { code: 23 }, j: { code: 36 },
  k: { code: 37 }, l: { code: 38 }, m: { code: 50 }, n: { code: 49 }, o: { code: 24 },
  p: { code: 25 }, q: { code: 16 }, r: { code: 19 }, s: { code: 31 }, t: { code: 20 },
  u: { code: 22 }, v: { code: 47 }, w: { code: 17 }, x: { code: 45 }, y: { code: 21 },
  z: { code: 44 },
  "0": { code: 11 }, "1": { code: 2 }, "2": { code: 3 }, "3": { code: 4 }, "4": { code: 5 },
  "5": { code: 6 }, "6": { code: 7 }, "7": { code: 8 }, "8": { code: 9 }, "9": { code: 10 },
  ")": { code: 11, shift: true }, "!": { code: 2, shift: true }, "@": { code: 3, shift: true },
  "#": { code: 4, shift: true }, "$": { code: 5, shift: true }, "%": { code: 6, shift: true },
  "^": { code: 7, shift: true }, "&": { code: 8, shift: true }, "*": { code: 9, shift: true },
  "(": { code: 10, shift: true },
  " ": { code: KEY.Space },
  "\n": { code: KEY.Enter },
  "-": { code: 12 }, "_": { code: 12, shift: true },
  "=": { code: 13 }, "+": { code: 13, shift: true },
  "[": { code: 26 }, "{": { code: 26, shift: true },
  "]": { code: 27 }, "}": { code: 27, shift: true },
  "\\": { code: 43 }, "|": { code: 43, shift: true },
  ";": { code: 39 }, ":": { code: 39, shift: true },
  "'": { code: 40 }, '"': { code: 40, shift: true },
  ",": { code: 51 }, "<": { code: 51, shift: true },
  ".": { code: 52 }, ">": { code: 52, shift: true },
  "/": { code: 53 }, "?": { code: 53, shift: true },
  "`": { code: 41 }, "~": { code: 41, shift: true },
};

function resolveAsciiKey(char: string): { code: number; shift: boolean } | undefined {
  if (char >= "A" && char <= "Z") {
    const lower = ASCII_KEYMAP[char.toLowerCase()];
    return lower ? { code: lower.code, shift: true } : undefined;
  }
  const direct = ASCII_KEYMAP[char];
  return direct ? { code: direct.code, shift: Boolean(direct.shift) } : undefined;
}

export function canTypeTextAsKeystrokes(text: string): boolean {
  for (const ch of text) {
    if (ch === "\r") continue;
    if (!resolveAsciiKey(ch)) return false;
  }
  return true;
}

/**
 * Inserts dictated text at the user's active cursor via clipboard-safe paste
 * with automatic typed-keystroke fallback and best-effort undo.
 */
export class TextInserterService {
  private lastInsertion: {
    text: string;
    method: "clipboard-paste" | "typed-fallback";
    insertedAt: number;
  } | null = null;

  private pendingRestoreTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly clipboard: ClipboardAdapter,
    private readonly keyboard: KeyboardAdapter,
    private readonly platform: NodeJS.Platform = process.platform,
    private readonly delayFn: (ms: number) => Promise<void> = (ms) =>
      new Promise((resolve) => setTimeout(resolve, ms)),
    private readonly timings: AppPasteTimings = DEFAULT_PASTE_TIMINGS
  ) {}

  async insertText(
    text: string,
    options: { preferTyped?: boolean; targetApp?: string } = {}
  ): Promise<InsertTextResult> {
    if (!text) {
      return { ok: false, method: "failed", error: "Nothing to insert." };
    }

    if (this.pendingRestoreTimer) {
      clearTimeout(this.pendingRestoreTimer);
      this.pendingRestoreTimer = null;
    }

    if (options.preferTyped && canTypeTextAsKeystrokes(text)) {
      return this.insertViaKeystrokes(text);
    }

    try {
      const resolvedTimings = resolveAppPasteTimings(options.targetApp, this.timings);
      const previous = await this.clipboard.capture();
      await this.clipboard.writeText(text);
      await this.delayFn(resolvedTimings.settleMs);

      const pasteModifier = this.platform === "darwin" ? KEY.Meta : KEY.Ctrl;
      this.keyboard.keyTap(KEY.V, [pasteModifier]);

      this.lastInsertion = {
        text,
        method: "clipboard-paste",
        insertedAt: Date.now(),
      };

      // Restore previous clipboard asynchronously only if user didn't overwrite it in the meantime
      this.scheduleClipboardRestore(text, previous, resolvedTimings.restoreMs);

      return { ok: true, method: "clipboard-paste" };
    } catch (pasteError) {
      if (canTypeTextAsKeystrokes(text)) {
        return this.insertViaKeystrokes(text);
      }

      return {
        ok: false,
        method: "failed",
        error:
          pasteError instanceof Error
            ? pasteError.message
            : "Could not paste into the active app.",
      };
    }
  }

  private insertViaKeystrokes(text: string): InsertTextResult {
    try {
      let typedLength = 0;
      for (const ch of text) {
        if (ch === "\r") continue;
        const spec = resolveAsciiKey(ch);
        if (!spec) {
          throw new Error(`Unsupported character for typed fallback: "${ch}"`);
        }
        this.keyboard.keyTap(spec.code, spec.shift ? [KEY.Shift] : []);
        typedLength += 1;
      }

      this.lastInsertion = {
        text: text.slice(0, typedLength),
        method: "typed-fallback",
        insertedAt: Date.now(),
      };
      return { ok: true, method: "typed-fallback" };
    } catch (error) {
      return {
        ok: false,
        method: "failed",
        error:
          error instanceof Error ? error.message : "Typed fallback failed.",
      };
    }
  }

  private scheduleClipboardRestore(
    expectedText: string,
    previous: ClipboardSnapshot,
    restoreMs = this.timings.restoreMs
  ): void {
    this.pendingRestoreTimer = setTimeout(() => {
      this.pendingRestoreTimer = null;
      void this.restoreIfUnchanged(expectedText, previous);
    }, restoreMs);
  }

  async restoreIfUnchanged(
    expectedText: string,
    previous: ClipboardSnapshot
  ): Promise<boolean> {
    try {
      const currentText = await this.clipboard.readText();
      if (currentText !== expectedText) {
        return false;
      }
      await this.clipboard.restore(previous);
      return true;
    } catch {
      return false;
    }
  }

  hasUndoableInsertion(): boolean {
    return Boolean(this.lastInsertion);
  }

  async undoLastInsertion(): Promise<UndoResult> {
    if (!this.lastInsertion) {
      return { ok: false, reason: "No recent dictation to undo." };
    }

    const target = this.lastInsertion;
    this.lastInsertion = null;

    await this.delayFn(40);

    try {
      if (target.method === "clipboard-paste") {
        const undoModifier = this.platform === "darwin" ? KEY.Meta : KEY.Ctrl;
        this.keyboard.keyTap(KEY.Z, [undoModifier]);
      } else {
        for (let i = 0; i < target.text.length; i++) {
          this.keyboard.keyTap(KEY.Backspace);
        }
      }

      return { ok: true, undoneText: target.text };
    } catch (error) {
      return {
        ok: false,
        reason:
          error instanceof Error ? error.message : "Could not send undo shortcut.",
      };
    }
  }

  dispose(): void {
    if (this.pendingRestoreTimer) {
      clearTimeout(this.pendingRestoreTimer);
      this.pendingRestoreTimer = null;
    }
  }
}
