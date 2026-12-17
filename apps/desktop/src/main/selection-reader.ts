import { MAX_SAMJHAO_TEXT_CHARS, type ActiveWindowInfo } from "@flow/core";
import {
  resolveAppPasteTimings,
  type ClipboardAdapter,
  type KeyboardAdapter,
} from "./inserter-service.js";

const KEY = {
  Ctrl: 29,
  Meta: 3675,
  C: 46,
} as const;

const COPY_SETTLE_MS = 35;
const COPY_POLL_INTERVAL_MS = 25;
const COPY_POLL_MAX_MS = 450;
const RETRY_POLL_MAX_MS = 350;

/**
 * Known password managers and credential vaults where Samjhao must never copy or read selections.
 * Kept exported so tests or future settings can extend safely.
 */
export const SENSITIVE_APP_PROCESS_BLOCKLIST: readonly string[] = [
  "1password",
  "bitwarden",
  "keepass",
  "keepassxc",
  "lastpass",
  "dashlane",
  "enpass",
  "roboform",
  "nordpass",
  "protonpass",
  "keeper",
];

export const SENSITIVE_TITLE_PATTERNS: readonly RegExp[] = [
  /\b(password|passcode|pin entry|log ?in|sign ?in|vault unlock|master key|seed phrase|recovery phrase|otp)\b/i,
];

/**
 * Checks whether the currently active external window looks like a password manager or login screen.
 */
export function isSensitiveWindow(activeWindow?: ActiveWindowInfo): boolean {
  if (!activeWindow) return false;
  const appLower = activeWindow.appName.trim().toLowerCase();
  const procLower = activeWindow.processPath?.trim().toLowerCase() ?? "";
  const title = activeWindow.windowTitle.trim();

  for (const blocked of SENSITIVE_APP_PROCESS_BLOCKLIST) {
    if (
      appLower.includes(blocked) ||
      procLower.includes(blocked) ||
      title.toLowerCase().includes(blocked)
    ) {
      return true;
    }
  }

  return SENSITIVE_TITLE_PATTERNS.some((pattern) => pattern.test(title));
}

export type SelectionReadResult =
  | {
      status: "ok";
      text: string;
      truncated: boolean;
      notice?: string;
    }
  | { status: "empty"; message: string }
  | { status: "blocked"; message: string }
  | { status: "error"; message: string };

export interface ReadSelectionOptions {
  activeWindow?: ActiveWindowInfo;
  waitForModifiersReleased?: () => Promise<void>;
  getHeldModifiers?: () => number[];
}

/**
 * Reads highlighted text in any active external window by swapping in a sentinel
 * clipboard string, dispatching Ctrl/Cmd+C, polling briefly, and ALWAYS restoring
 * the previous clipboard snapshot in a finally block.
 */
export class SelectionReader {
  private sentinelSeq = 0;

  constructor(
    private readonly clipboard: ClipboardAdapter,
    private readonly keyboard: KeyboardAdapter,
    private readonly platform: NodeJS.Platform = process.platform,
    private readonly delayFn: (ms: number) => Promise<void> = (ms) =>
      new Promise((resolve) => setTimeout(resolve, ms))
  ) {}

  async read(options: ReadSelectionOptions = {}): Promise<SelectionReadResult> {
    if (isSensitiveWindow(options.activeWindow)) {
      return {
        status: "blocked",
        message: "Is app mein Samjhao band hai",
      };
    }

    if (options.waitForModifiersReleased) {
      await options.waitForModifiersReleased();
    }

    let snapshot;
    try {
      snapshot = await this.clipboard.capture();
    } catch {
      return {
        status: "error",
        message: "Could not access the system clipboard.",
      };
    }

    this.sentinelSeq += 1;
    const sentinel = `__VAANI_SAMJHAO_SENTINEL_${Date.now()}_${this.sentinelSeq}__`;

    try {
      await this.clipboard.writeText(sentinel);
      await this.delayFn(COPY_SETTLE_MS);

      const copyModifier = this.platform === "darwin" ? KEY.Meta : KEY.Ctrl;

      const releaseLingeringModifiers = async (): Promise<void> => {
        const held = options.getHeldModifiers?.() ?? [];
        if (held.length > 0 && this.keyboard.releaseModifiers) {
          this.keyboard.releaseModifiers(held);
          await this.delayFn(18);
        }
      };

      const dispatchCopy = async (): Promise<void> => {
        await releaseLingeringModifiers();
        if (this.keyboard.tapCombo) {
          await this.keyboard.tapCombo(KEY.C, [copyModifier]);
        } else {
          this.keyboard.keyTap(KEY.C, [copyModifier]);
        }
      };

      const pollForClipboardChange = async (
        initialDelayMs: number,
        maxPollMs: number
      ): Promise<string> => {
        await this.delayFn(initialDelayMs);
        let elapsed = 0;
        let current = await this.clipboard.readText();
        while (current === sentinel && elapsed < maxPollMs) {
          await this.delayFn(COPY_POLL_INTERVAL_MS);
          elapsed += COPY_POLL_INTERVAL_MS;
          current = await this.clipboard.readText();
        }
        return current;
      };

      const appTimings = resolveAppPasteTimings(options.activeWindow?.appName);
      const initialWait = Math.min(80, Math.max(30, appTimings.settleMs));

      await dispatchCopy();
      let capturedText = await pollForClipboardChange(initialWait, COPY_POLL_MAX_MS);

      // Slow browser tabs or just-refocused windows occasionally drop the first shortcut; retry once cleanly.
      if (capturedText === sentinel) {
        await dispatchCopy();
        capturedText = await pollForClipboardChange(50, RETRY_POLL_MAX_MS);
      }

      if (capturedText === sentinel) {
        return {
          status: "empty",
          message: "Pehle text select karo",
        };
      }

      const trimmed = capturedText.trim();
      if (!trimmed) {
        return {
          status: "empty",
          message: "Pehle text select karo",
        };
      }

      if (trimmed.length > MAX_SAMJHAO_TEXT_CHARS) {
        return {
          status: "ok",
          text: trimmed.slice(0, MAX_SAMJHAO_TEXT_CHARS),
          truncated: true,
          notice: "text lamba tha, pehle hisse ko samjhaya",
        };
      }

      return {
        status: "ok",
        text: trimmed,
        truncated: false,
      };
    } catch {
      return {
        status: "error",
        message: "Could not read selected text cleanly. Please retry.",
      };
    } finally {
      try {
        await this.clipboard.restore(snapshot);
      } catch {
        // Best-effort restore
      }
    }
  }
}
