import electron from "electron";
import uiohookPkg from "uiohook-napi";
import {
  TextInserterService,
  type ClipboardAdapter,
  type ClipboardSnapshot,
  type KeyboardAdapter,
} from "./inserter-service.js";

const { clipboard } = electron;
const { uIOhook } = uiohookPkg;

/**
 * Creates a ClipboardAdapter backed by Electron's W3C async Clipboard / ClipboardItem API
 * so images, rich formats, and plain text are captured and restored cleanly.
 */
export function createElectronClipboardAdapter(): ClipboardAdapter {
  return {
    async capture(): Promise<ClipboardSnapshot> {
      const text = await clipboard.readText().catch(() => "");
      const items = await clipboard.read().catch(() => []);
      return {
        text,
        hasRichData: items.length > 0,
        rawItems: items,
      };
    },
    async writeText(text: string): Promise<void> {
      await clipboard.writeText(text);
    },
    async readText(): Promise<string> {
      return clipboard.readText();
    },
    async restore(snapshot: ClipboardSnapshot): Promise<void> {
      if (snapshot.rawItems && snapshot.rawItems.length > 0) {
        try {
          await clipboard.write(snapshot.rawItems as Electron.ClipboardItem[]);
          return;
        } catch {
          // Fall back cleanly if rich format reconstruction fails
        }
      }

      if (snapshot.text) {
        await clipboard.writeText(snapshot.text);
      } else {
        clipboard.clear();
      }
    },
  };
}

const waitMs = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export function createElectronKeyboardAdapter(): KeyboardAdapter {
  return {
    keyTap: (keycode, modifiers) => {
      uIOhook.keyTap(keycode, modifiers);
    },
    tapCombo: async (keycode, modifiers = []) => {
      const pressedMods: number[] = [];
      try {
        for (const mod of modifiers) {
          uIOhook.keyToggle(mod, "down");
          pressedMods.push(mod);
        }
        if (pressedMods.length > 0) {
          await waitMs(14);
        }
        uIOhook.keyToggle(keycode, "down");
        await waitMs(16);
        uIOhook.keyToggle(keycode, "up");
        if (pressedMods.length > 0) {
          await waitMs(12);
        }
      } finally {
        for (let i = pressedMods.length - 1; i >= 0; i--) {
          uIOhook.keyToggle(pressedMods[i]!, "up");
        }
      }
    },
    releaseModifiers: (keycodes) => {
      for (const code of keycodes) {
        uIOhook.keyToggle(code, "up");
      }
    },
  };
}

/**
 * Creates a TextInserterService backed by Electron's async Clipboard API
 * and uiohook-napi keystroke simulation.
 */
export function createElectronTextInserter(): TextInserterService {
  return new TextInserterService(
    createElectronClipboardAdapter(),
    createElectronKeyboardAdapter(),
    process.platform
  );
}
