import { describe, expect, it, vi } from "vitest";
import {
  TextInserterService,
  canTypeTextAsKeystrokes,
  resolveAppPasteTimings,
  type ClipboardAdapter,
  type ClipboardSnapshot,
  type KeyboardAdapter,
} from "../src/main/inserter-service.js";

function createFakeClipboard(initialText = "user copied link"): {
  adapter: ClipboardAdapter;
  getCurrentText: () => string;
  restoreCalls: number;
} {
  let currentText = initialText;
  let restoreCalls = 0;

  const adapter: ClipboardAdapter = {
    async capture(): Promise<ClipboardSnapshot> {
      return { text: currentText, hasRichData: Boolean(currentText) };
    },
    async writeText(text: string): Promise<void> {
      currentText = text;
    },
    async readText(): Promise<string> {
      return currentText;
    },
    async restore(snapshot: ClipboardSnapshot): Promise<void> {
      restoreCalls += 1;
      currentText = snapshot.text;
    },
  };

  return {
    adapter,
    getCurrentText: () => currentText,
    get restoreCalls() {
      return restoreCalls;
    },
  };
}

describe("TextInserterService", () => {
  it("writes text to clipboard, sends Ctrl+V on Windows, and restores old clipboard safely", async () => {
    const clip = createFakeClipboard("important url");
    const taps: Array<{ code: number; mods: number[] }> = [];
    const keyboard: KeyboardAdapter = {
      keyTap: (code, mods = []) => taps.push({ code, mods }),
    };

    const inserter = new TextInserterService(
      clip.adapter,
      keyboard,
      "win32",
      async () => {},
      { settleMs: 0, restoreMs: 20 }
    );

    const result = await inserter.insertText("Hello world");
    expect(result).toEqual({ ok: true, method: "clipboard-paste" });
    expect(taps).toEqual([{ code: 47, mods: [29] }]); // Ctrl + V
    expect(clip.getCurrentText()).toBe("Hello world");

    // Wait for delayed restore
    await new Promise((r) => setTimeout(r, 40));
    expect(clip.getCurrentText()).toBe("important url");
  });

  it("uses Cmd+V (Meta) on macOS", async () => {
    const clip = createFakeClipboard("prev");
    const taps: Array<{ code: number; mods: number[] }> = [];
    const keyboard: KeyboardAdapter = {
      keyTap: (code, mods = []) => taps.push({ code, mods }),
    };

    const inserter = new TextInserterService(
      clip.adapter,
      keyboard,
      "darwin",
      async () => {}
    );

    await inserter.insertText("Mac paste");
    inserter.dispose();
    expect(taps).toEqual([{ code: 47, mods: [3675] }]); // Meta + V
  });

  it("skips clipboard restore if the user copied something else in the meantime", async () => {
    const clip = createFakeClipboard("old item");
    const inserter = new TextInserterService(
      clip.adapter,
      { keyTap: vi.fn() },
      "win32",
      async () => {}
    );

    await inserter.restoreIfUnchanged("Dictated text", {
      text: "old item",
      hasRichData: true,
    });
    expect(clip.getCurrentText()).toBe("old item");

    // Simulate user copying something new while clipboard had Dictated text
    await clip.adapter.writeText("user new copy");
    const restored = await inserter.restoreIfUnchanged("Dictated text", {
      text: "old item",
      hasRichData: true,
    });
    expect(restored).toBe(false);
    expect(clip.getCurrentText()).toBe("user new copy");
  });

  it("falls back to typed ASCII keystrokes when clipboard paste throws", async () => {
    const taps: Array<{ code: number; mods: number[] }> = [];
    const brokenClipboard: ClipboardAdapter = {
      capture: async () => {
        throw new Error("Clipboard locked");
      },
      writeText: async () => {},
      readText: async () => "",
      restore: async () => {},
    };

    const inserter = new TextInserterService(
      brokenClipboard,
      { keyTap: (code, mods = []) => taps.push({ code, mods }) },
      "win32",
      async () => {}
    );

    const res = await inserter.insertText("Hi!");
    expect(res).toEqual({ ok: true, method: "typed-fallback" });
    expect(taps).toHaveLength(3); // H, i, !
  });

  it("supports best-effort Undo once and clears undo state afterward", async () => {
    const clip = createFakeClipboard("prev");
    const taps: Array<{ code: number; mods: number[] }> = [];
    const inserter = new TextInserterService(
      clip.adapter,
      { keyTap: (code, mods = []) => taps.push({ code, mods }) },
      "win32",
      async () => {}
    );

    await inserter.insertText("Test paste");
    inserter.dispose();
    taps.length = 0;

    const firstUndo = await inserter.undoLastInsertion();
    expect(firstUndo.ok).toBe(true);
    expect(taps).toEqual([{ code: 44, mods: [29] }]); // Ctrl + Z

    const secondUndo = await inserter.undoLastInsertion();
    expect(secondUndo.ok).toBe(false);
  });

  it("detects ASCII vs Unicode keystroke capability cleanly", () => {
    expect(canTypeTextAsKeystrokes("Hello, world! 123\n")).toBe(true);
    expect(canTypeTextAsKeystrokes("नमस्ते")).toBe(false);
  });

  it("uses extended settle and restore delays for rich apps like Word and WhatsApp Web", () => {
    const notepadTimings = resolveAppPasteTimings("Notepad");
    const wordTimings = resolveAppPasteTimings("Microsoft Word WINWORD");
    const whatsappTimings = resolveAppPasteTimings("Google Chrome WhatsApp Web");

    expect(wordTimings.settleMs).toBeGreaterThan(notepadTimings.settleMs);
    expect(wordTimings.restoreMs).toBeGreaterThan(notepadTimings.restoreMs);
    expect(whatsappTimings.restoreMs).toBe(wordTimings.restoreMs);
  });

  it("passes targetApp settle delay when inserting into a slow target app", async () => {
    const clip = createFakeClipboard("prior");
    const delays: number[] = [];
    const inserter = new TextInserterService(
      clip.adapter,
      { keyTap: vi.fn() },
      "win32",
      async (ms) => {
        delays.push(ms);
      }
    );

    await inserter.insertText("Namaste team", { targetApp: "WhatsApp Web" });
    inserter.dispose();
    expect(delays[0]).toBeGreaterThanOrEqual(80);
  });
});
