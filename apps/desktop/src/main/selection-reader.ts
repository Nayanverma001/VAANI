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

const COPY_SETTLE_MS = 25;
const COPY_POLL_INTERVAL_MS = 25;
const COPY_POLL_MAX_MS = 300;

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
      this.keyboard.keyTap(KEY.C, [copyModifier]);

      const appTimings = resolveAppPasteTimings(options.activeWindow?.appName);
      const initialWait = Math.min(70, Math.max(25, appTimings.settleMs));
      await this.delayFn(initialWait);

      let elapsed = 0;
      let capturedText = await this.clipboard.readText();

      while (capturedText === sentinel && elapsed < COPY_POLL_MAX_MS) {
        await this.delayFn(COPY_POLL_INTERVAL_MS);
        elapsed += COPY_POLL_INTERVAL_MS;
        capturedText = await this.clipboard.readText();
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
