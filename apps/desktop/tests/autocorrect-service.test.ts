import { describe, expect, it, vi } from "vitest";
import {
  AUTOCORRECT_KEYS,
  AutocorrectService,
  KEYCODE_TO_CHAR,
} from "../src/main/autocorrect-service.js";
import type { GlobalHookAdapter, HookModifierFlags } from "../src/main/hotkey-service.js";

const CHAR_CODE = new Map<string, number>(
  Object.entries(KEYCODE_TO_CHAR).map(([code, ch]) => [ch, Number(code)])
);

function createFakeHook() {
  let downCb: ((code: number, mod?: HookModifierFlags) => void) | null = null;
  const hook: GlobalHookAdapter = {
    onKeyDown: (cb) => {
      downCb = cb;
    },
    onKeyUp: () => {},
    start: () => {},
    stop: () => {},
  };
  return {
    hook,
    press(code: number, mod?: HookModifierFlags) {
      downCb?.(code, mod);
    },
    type(word: string) {
      for (const ch of word) {
        const lower = ch.toLowerCase();
        const code = CHAR_CODE.get(lower)!;
        downCb?.(code, ch !== lower ? { alt: false, ctrl: false, shift: true, meta: false } : undefined);
      }
    },
  };
}

describe("AutocorrectService", () => {
  it("replaces typos on Space, skips Hinglish, respects blocklist, and undoes on Backspace", async () => {
    const fake = createFakeHook();
    const taps: number[] = [];
    let currentApp = "Notepad";

    const svc = new AutocorrectService(
      {
        autocorrectEnabled: true,
        autocorrectFixContractions: true,
        autocorrectBlockedApps: [],
      },
      fake.hook,
      {
        getDictionary: () => [],
        getActiveWindow: async () => ({ appName: currentApp, windowTitle: currentApp }),
        keyboard: {
          keyTap: (code) => {
            taps.push(code);
          },
          tapCombo: async () => {},
          releaseModifiers: () => {},
        },
      }
    );
    svc.start();

    // 1. Typo "teh " -> 4 backspaces + "the "
    await new Promise((r) => setTimeout(r, 20));
    fake.type("teh");
    fake.press(AUTOCORRECT_KEYS.Space);
    await vi.waitFor(() => expect(svc.getStats().fixedCount).toBe(1));
    expect(taps.slice(0, 4)).toEqual([14, 14, 14, 14]);
    expect(taps.slice(4)).toEqual([
      CHAR_CODE.get("t")!,
      CHAR_CODE.get("h")!,
      CHAR_CODE.get("e")!,
      AUTOCORRECT_KEYS.Space,
    ]);

    // 2. Immediate Backspace undoes back to "teh"
    taps.length = 0;
    await new Promise((r) => setTimeout(r, 120));
    fake.press(AUTOCORRECT_KEYS.Backspace);
    await vi.waitFor(() => expect(svc.getStats().fixedCount).toBe(0));
    expect(taps.slice(0, 3)).toEqual([14, 14, 14]);
    expect(taps.slice(3)).toEqual([
      CHAR_CODE.get("t")!,
      CHAR_CODE.get("e")!,
      CHAR_CODE.get("h")!,
    ]);

    // 3. Hinglish word "bhai " is ignored untouched
    taps.length = 0;
    await new Promise((r) => setTimeout(r, 120));
    fake.type("bhai");
    fake.press(AUTOCORRECT_KEYS.Space);
    await new Promise((r) => setTimeout(r, 40));
    expect(taps).toHaveLength(0);

    // 4. Blocked app (Code.exe) skips replacement cleanly
    currentApp = "Code.exe";
    await new Promise((r) => setTimeout(r, 450));
    fake.type("teh");
    fake.press(AUTOCORRECT_KEYS.Space);
    await new Promise((r) => setTimeout(r, 40));
    expect(taps).toHaveLength(0);
    expect(svc.getStats().pausedForApp).toBe("Code.exe");

    svc.stop();
  });
});
