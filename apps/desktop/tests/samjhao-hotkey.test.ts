import { describe, expect, it } from "vitest";
import type { GlobalHookAdapter, HookModifierFlags } from "../src/main/hotkey-service.js";
import {
  COMBO_KEYCODES,
  SamjhaoHotkeyService,
  detectSamjhaoHotkeyConflict,
  parseSamjhaoHotkey,
} from "../src/main/samjhao-hotkey-service.js";

function createFakeHook() {
  let down: ((keycode: number, modifiers?: HookModifierFlags) => void) | null = null;
  let up: ((keycode: number, modifiers?: HookModifierFlags) => void) | null = null;

  const adapter: GlobalHookAdapter = {
    onKeyDown: (cb) => {
      down = cb;
    },
    onKeyUp: (cb) => {
      up = cb;
    },
    start: () => {},
    stop: () => {},
  };

  return {
    adapter,
    press: (keycode: number, modifiers?: HookModifierFlags) => down?.(keycode, modifiers),
    release: (keycode: number, modifiers?: HookModifierFlags) => up?.(keycode, modifiers),
  };
}

describe("SamjhaoHotkeyService", () => {
  it("parses supported combos and detects dictation conflicts cleanly", () => {
    expect(parseSamjhaoHotkey("Alt+Q")).toEqual({
      hotkey: "Alt+Q",
      triggerKeycode: COMBO_KEYCODES.Q,
      requireAlt: true,
      requireCtrl: false,
      requireShift: false,
    });
    expect(detectSamjhaoHotkeyConflict("RightAlt", "Alt+Q")).toBeUndefined();
    expect(detectSamjhaoHotkeyConflict("AnyAlt", "Alt+Q")).toContain("AnyAlt");
    expect(detectSamjhaoHotkeyConflict("AnyAlt", "Ctrl+Shift+E")).toBeUndefined();
  });

  it("triggers once on Alt+Q without double-firing on OS key repeats", async () => {
    const fake = createFakeHook();
    const fired: string[] = [];
    let releasedResolver: ((timeoutMs?: number) => Promise<void>) | undefined;

    const service = new SamjhaoHotkeyService(
      { samjhaoEnabled: true, samjhaoHotkey: "Alt+Q", hotkey: "RightAlt" },
      fake.adapter,
      {
        onTrigger: (evt) => {
          fired.push(evt.hotkey);
          releasedResolver = evt.waitForModifiersReleased;
        },
      }
    );
    service.start();

    // Pressing Q alone should not fire Alt+Q
    fake.press(COMBO_KEYCODES.Q);
    fake.release(COMBO_KEYCODES.Q);
    expect(fired).toEqual([]);

    // Pressing Ctrl+Alt+Q (extra modifier) should not fire Alt+Q
    fake.press(COMBO_KEYCODES.LeftCtrl);
    fake.press(COMBO_KEYCODES.LeftAlt);
    fake.press(COMBO_KEYCODES.Q);
    fake.release(COMBO_KEYCODES.Q);
    fake.release(COMBO_KEYCODES.LeftAlt);
    fake.release(COMBO_KEYCODES.LeftCtrl);
    expect(fired).toEqual([]);

    // Exact LeftAlt + Q with OS auto-repeat on Q fires once and awaits Alt release
    fake.press(COMBO_KEYCODES.LeftAlt);
    fake.press(COMBO_KEYCODES.Q);
    fake.press(COMBO_KEYCODES.Q);
    expect(fired).toEqual(["Alt+Q"]);

    let waitedDone = false;
    const waitPromise = releasedResolver!(500).then(() => {
      waitedDone = true;
    });
    await Promise.resolve();
    expect(waitedDone).toBe(false);

    fake.release(COMBO_KEYCODES.Q);
    fake.release(COMBO_KEYCODES.LeftAlt);
    await waitPromise;
    expect(waitedDone).toBe(true);
  });

  it("supports disabling and switching to Ctrl+Shift+E dynamically", () => {
    const fake = createFakeHook();
    const fired: string[] = [];

    const service = new SamjhaoHotkeyService(
      { samjhaoEnabled: false, samjhaoHotkey: "Alt+Q", hotkey: "RightAlt" },
      fake.adapter,
      { onTrigger: (evt) => fired.push(evt.hotkey) }
    );
    service.start();

    fake.press(COMBO_KEYCODES.LeftAlt);
    fake.press(COMBO_KEYCODES.Q);
    fake.release(COMBO_KEYCODES.Q);
    fake.release(COMBO_KEYCODES.LeftAlt);
    expect(fired).toEqual([]);

    service.applySettings({
      samjhaoEnabled: true,
      samjhaoHotkey: "Ctrl+Shift+E",
      hotkey: "RightAlt",
    });

    fake.press(COMBO_KEYCODES.LeftCtrl);
    fake.press(COMBO_KEYCODES.LeftShift);
    fake.press(COMBO_KEYCODES.E);
    fake.release(COMBO_KEYCODES.E);
    fake.release(COMBO_KEYCODES.LeftShift);
    fake.release(COMBO_KEYCODES.LeftCtrl);
    expect(fired).toEqual(["Ctrl+Shift+E"]);
  });

  it("self-heals stale Ctrl key from OS modifier flags and honors live modifier polling", async () => {
    const fake = createFakeHook();
    const fired: string[] = [];
    let liveAlt = true;
    let releasedFn: ((ms?: number) => Promise<void>) | undefined;

    const service = new SamjhaoHotkeyService(
      { samjhaoEnabled: true, samjhaoHotkey: "Alt+Q", hotkey: "RightAlt" },
      fake.adapter,
      {
        getLiveModifiers: () => ({
          alt: liveAlt,
          ctrl: false,
          shift: false,
          meta: false,
        }),
        onTrigger: (evt) => {
          fired.push(evt.hotkey);
          releasedFn = evt.waitForModifiersReleased;
        },
      }
    );
    service.start();

    // Simulate a missed keyup for LeftCtrl across Alt+Tab/UAC, then user presses Alt+Q with live OS flags showing ctrl=false
    fake.press(COMBO_KEYCODES.LeftCtrl);
    fake.press(COMBO_KEYCODES.LeftAlt, { alt: true, ctrl: false, shift: false, meta: false });
    fake.press(COMBO_KEYCODES.Q, { alt: true, ctrl: false, shift: false, meta: false });
    expect(fired).toEqual(["Alt+Q"]);
    expect(service.getHeldModifierKeycodes()).toEqual([COMBO_KEYCODES.LeftAlt]);

    liveAlt = false;
    await releasedFn!(250);
    expect(service.getHeldModifierKeycodes()).toEqual([]);
  });
});
