import electron from "electron";
import uiohookPkg from "uiohook-napi";
import {
  TextInserterService,
  type ClipboardAdapter,
  type ClipboardSnapshot,
} from "./inserter-service.js";

const { clipboard } = electron;
const { uIOhook } = uiohookPkg;

/**
 * Creates a TextInserterService backed by Electron's async Clipboard API
 * and uiohook-napi keystroke simulation.
 */
export function createElectronTextInserter(): TextInserterService {
  const clipboardAdapter: ClipboardAdapter = {
    async capture(): Promise<ClipboardSnapshot> {
      const [text, items] = await Promise.all([
        clipboard.readText().catch(() => ""),
        clipboard.read().catch(() => []),
      ]);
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
          // Fall back to plain text if rich format reconstruction fails
        }
      }

      if (snapshot.text) {
        await clipboard.writeText(snapshot.text);
      } else {
        clipboard.clear();
      }
    },
  };

  return new TextInserterService(
    clipboardAdapter,
    {
      keyTap: (keycode, modifiers) => {
        uIOhook.keyTap(keycode, modifiers);
      },
    },
    process.platform
  );
}
