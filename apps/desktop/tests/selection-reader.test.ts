import { describe, expect, it, vi } from "vitest";
import type {
  ClipboardAdapter,
  ClipboardSnapshot,
  KeyboardAdapter,
} from "../src/main/inserter-service.js";
import { SelectionReader, isSensitiveWindow } from "../src/main/selection-reader.js";

function createFakeClipboard(
  initialSnapshot: ClipboardSnapshot = { text: "existing item", hasRichData: false },
  options: { simulateCopiedText?: string; throwOnWriteText?: boolean } = {}
) {
  let activeSnapshot: ClipboardSnapshot = { ...initialSnapshot };
  let capturedCount = 0;
  const restoredSnapshots: ClipboardSnapshot[] = [];

  const adapter: ClipboardAdapter = {
    async capture() {
      capturedCount += 1;
      return { ...activeSnapshot };
    },
    async writeText(text: string) {
      if (options.throwOnWriteText) throw new Error("clipboard locked");
      activeSnapshot = { text, hasRichData: false };
    },
    async readText() {
      return activeSnapshot.text;
    },
    async restore(snapshot: ClipboardSnapshot) {
      restoredSnapshots.push(snapshot);
      activeSnapshot = { ...snapshot };
    },
  };

  return {
    adapter,
    setText: (text: string) => {
      activeSnapshot = { text, hasRichData: false };
    },
    getCurrentSnapshot: () => activeSnapshot,
    getCapturedCount: () => capturedCount,
    getRestoredSnapshots: () => restoredSnapshots,
  };
}

describe("SelectionReader", () => {
  it("detects sentinel unchanged when nothing is selected and restores rich/image clipboard", async () => {
    const richImage = { fakeNativeImage: true };
    const clip = createFakeClipboard({
      text: "",
      hasRichData: true,
      rawItems: [{ image: richImage }],
    });
    const taps: Array<{ code: number; mods: number[] }> = [];
    const keyboard: KeyboardAdapter = {
      keyTap: (code, mods = []) => taps.push({ code, mods }),
    };

    const reader = new SelectionReader(clip.adapter, keyboard, "win32", async () => {});
    const result = await reader.read();

    expect(result).toEqual({ status: "empty", message: "Pehle text select karo" });
    expect(taps).toEqual([
      { code: 46, mods: [29] },
      { code: 46, mods: [29] },
    ]); // Initial Ctrl + C + one retry
    expect(clip.getCurrentSnapshot().rawItems).toEqual([{ image: richImage }]);
    expect(clip.getRestoredSnapshots()).toHaveLength(1);
  });

  it("reads normal highlighted text and ALWAYS restores clipboard after", async () => {
    const clip = createFakeClipboard({ text: "prior user note", hasRichData: false });
    const keyboard: KeyboardAdapter = {
      keyTap: () => {
        clip.setText("  Indemnity means financial protection.  ");
      },
    };

    const reader = new SelectionReader(clip.adapter, keyboard, "win32", async () => {});
    const result = await reader.read();

    expect(result).toEqual({
      status: "ok",
      text: "Indemnity means financial protection.",
      truncated: false,
    });
    expect(clip.getCurrentSnapshot().text).toBe("prior user note");
  });

  it("ALWAYS restores previous clipboard even when Ctrl+C simulation throws", async () => {
    const clip = createFakeClipboard({ text: "keep me safe", hasRichData: false });
    const keyboard: KeyboardAdapter = {
      keyTap: () => {
        throw new Error("Simulated OS input failure");
      },
    };

    const reader = new SelectionReader(clip.adapter, keyboard, "win32", async () => {});
    const result = await reader.read();

    expect(result.status).toBe("error");
    expect(clip.getCurrentSnapshot().text).toBe("keep me safe");
    expect(clip.getRestoredSnapshots()).toHaveLength(1);
  });

  it("caps selection text at 6000 chars and includes truncation notice", async () => {
    const clip = createFakeClipboard({ text: "old", hasRichData: false });
    const longSelection = "A".repeat(6500);
    const keyboard: KeyboardAdapter = {
      keyTap: () => {
        clip.setText(longSelection);
      },
    };

    const reader = new SelectionReader(clip.adapter, keyboard, "win32", async () => {});
    const result = await reader.read();

    expect(result.status).toBe("ok");
    if (result.status === "ok") {
      expect(result.text).toHaveLength(6000);
      expect(result.truncated).toBe(true);
      expect(result.notice).toBe("text lamba tha, pehle hisse ko samjhaya");
    }
    expect(clip.getCurrentSnapshot().text).toBe("old");
  });

  it("blocks password managers and password window titles without touching clipboard", async () => {
    const clip = createFakeClipboard({ text: "secret", hasRichData: false });
    const tapSpy = vi.fn();

    const reader = new SelectionReader(
      clip.adapter,
      { keyTap: tapSpy },
      "win32",
      async () => {}
    );

    expect(isSensitiveWindow({ appName: "Bitwarden", windowTitle: "Vault" })).toBe(true);
    expect(isSensitiveWindow({ appName: "chrome", windowTitle: "Sign in - HDFC Bank" })).toBe(true);
    expect(isSensitiveWindow({ appName: "chrome", windowTitle: "React Bits Docs" })).toBe(false);

    const blocked = await reader.read({
      activeWindow: { appName: "1Password", windowTitle: "Unlock Vault" },
    });
    expect(blocked).toEqual({ status: "blocked", message: "Is app mein Samjhao band hai" });
    expect(clip.getCapturedCount()).toBe(0);
    expect(tapSpy).not.toHaveBeenCalled();
  });

  it("waits for modifier release and uses Cmd+C on macOS", async () => {
    const order: string[] = [];
    const clip = createFakeClipboard({ text: "prev", hasRichData: false });
    const taps: Array<{ code: number; mods: number[] }> = [];

    const reader = new SelectionReader(
      clip.adapter,
      {
        keyTap: (code, mods = []) => {
          order.push("copy");
          taps.push({ code, mods });
          clip.setText("mac copied line");
        },
      },
      "darwin",
      async () => {}
    );

    const result = await reader.read({
      waitForModifiersReleased: async () => {
        order.push("released");
      },
    });

    expect(order).toEqual(["released", "copy"]);
    expect(taps).toEqual([{ code: 46, mods: [3675] }]); // Meta + C
    expect(result).toEqual({ status: "ok", text: "mac copied line", truncated: false });
  });

  it("retries copy once cleanly if first shortcut is delayed and releases held Alt first", async () => {
    const events: string[] = [];
    const clip = createFakeClipboard({ text: "prior", hasRichData: false });
    let copyAttempts = 0;

    const reader = new SelectionReader(
      clip.adapter,
      {
        keyTap: () => {},
        releaseModifiers: (codes) => {
          events.push(`release:${codes.join(",")}`);
        },
        tapCombo: async (code, mods = []) => {
          copyAttempts += 1;
          events.push(`combo:${code}:${mods.join(",")}`);
          if (copyAttempts === 2) {
            clip.setText("Recovered paragraph on second attempt.");
          }
        },
      },
      "win32",
      async () => {}
    );

    const result = await reader.read({
      getHeldModifiers: () => [56], // LeftAlt still down
    });

    expect(result).toEqual({
      status: "ok",
      text: "Recovered paragraph on second attempt.",
      truncated: false,
    });
    expect(events).toEqual([
      "release:56",
      "combo:46:29",
      "release:56",
      "combo:46:29",
    ]);
    expect(clip.getCurrentSnapshot().text).toBe("prior");
  });
});
