import { describe, expect, it, vi } from "vitest";
import { HOTKEY_KEYCODES, HotkeyService, type GlobalHookAdapter } from "../src/main/hotkey-service.js";
import type { RecordingCommand } from "../src/shared/ipc.js";

function createFakeHook() {
  let downHandler: ((keycode: number) => void) | null = null;
  let upHandler: ((keycode: number) => void) | null = null;
  const start = vi.fn();
  const stop = vi.fn();

  const adapter: GlobalHookAdapter = {
    onKeyDown: (cb) => {
      downHandler = cb;
    },
    onKeyUp: (cb) => {
      upHandler = cb;
    },
    start,
    stop,
  };

  return {
    adapter,
    start,
    stop,
    press: (keycode: number) => downHandler?.(keycode),
    release: (keycode: number) => upHandler?.(keycode),
  };
}

describe("HotkeyService", () => {
  it("starts and stops recording in hold mode for the configured hotkey only", () => {
    const fake = createFakeHook();
    const commands: RecordingCommand[] = [];

    const service = new HotkeyService(
      { hotkey: "RightAlt", hotkeyMode: "hold" },
      fake.adapter,
      { onRecordingCommand: (cmd) => commands.push(cmd) }
    );

    const status = service.start();
    expect(status.active).toBe(true);
    expect(fake.start).toHaveBeenCalledTimes(1);

    // Unrelated key must be ignored
    fake.press(HOTKEY_KEYCODES["F9"]!);
    fake.release(HOTKEY_KEYCODES["F9"]!);
    expect(commands).toHaveLength(0);

    // Target key press + OS auto-repeat + release
    fake.press(HOTKEY_KEYCODES["RightAlt"]!);
    fake.press(HOTKEY_KEYCODES["RightAlt"]!);
    fake.release(HOTKEY_KEYCODES["RightAlt"]!);

    expect(commands).toEqual([
      { action: "start", source: "hotkey" },
      { action: "stop", source: "hotkey" },
    ]);
  });

  it("supports manual start/stop without changing hold mode", () => {
    const fake = createFakeHook();
    const commands: RecordingCommand[] = [];

    const service = new HotkeyService(
      { hotkey: "RightAlt", hotkeyMode: "hold" },
      fake.adapter,
      { onRecordingCommand: (cmd) => commands.push(cmd) }
    );
    service.start();

    service.toggleManualRecording();
    service.toggleManualRecording();

    expect(commands).toEqual([
      { action: "start", source: "manual" },
      { action: "stop", source: "manual" },
    ]);

    // Hold mode must still work normally afterward
    fake.press(HOTKEY_KEYCODES["RightAlt"]!);
    fake.release(HOTKEY_KEYCODES["RightAlt"]!);
    expect(commands.slice(2)).toEqual([
      { action: "start", source: "hotkey" },
      { action: "stop", source: "hotkey" },
    ]);
  });

  it("supports AnyAlt (Left Alt or Right Alt) seamlessly without conflict", () => {
    const fake = createFakeHook();
    const commands: RecordingCommand[] = [];

    const service = new HotkeyService(
      { hotkey: "AnyAlt", hotkeyMode: "hold" },
      fake.adapter,
      { onRecordingCommand: (cmd) => commands.push(cmd) }
    );
    service.start();

    fake.press(HOTKEY_KEYCODES["LeftAlt"]!);
    fake.release(HOTKEY_KEYCODES["LeftAlt"]!);
    fake.press(HOTKEY_KEYCODES["RightAlt"]!);
    fake.release(HOTKEY_KEYCODES["RightAlt"]!);

    expect(commands).toEqual([
      { action: "start", source: "hotkey" },
      { action: "stop", source: "hotkey" },
      { action: "start", source: "hotkey" },
      { action: "stop", source: "hotkey" },
    ]);
  });

  it("reports accessibility requirement instead of starting hook when untrusted", () => {
    const fake = createFakeHook();
    const service = new HotkeyService(
      { hotkey: "RightAlt", hotkeyMode: "hold" },
      fake.adapter,
      {
        isAccessibilityTrusted: () => false,
        onRecordingCommand: () => {},
      }
    );

    const status = service.start();
    expect(status.active).toBe(false);
    expect(status.accessibilityRequired).toBe(true);
    expect(fake.start).not.toHaveBeenCalled();
  });

  it("stops active recording cleanly when hotkey settings change", () => {
    const fake = createFakeHook();
    const commands: RecordingCommand[] = [];
    const service = new HotkeyService(
      { hotkey: "F9", hotkeyMode: "toggle" },
      fake.adapter,
      { onRecordingCommand: (cmd) => commands.push(cmd) }
    );
    service.start();

    fake.press(HOTKEY_KEYCODES["F9"]!);
    fake.release(HOTKEY_KEYCODES["F9"]!);
    service.applySettings({ hotkey: "F8", hotkeyMode: "hold" });

    expect(commands).toEqual([
      { action: "start", source: "hotkey" },
      { action: "stop", source: "manual" },
    ]);
  });
});
