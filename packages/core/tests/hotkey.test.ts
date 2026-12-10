import { describe, expect, it } from "vitest";
import { HotkeyStateMachine } from "../src/index.js";

describe("HotkeyStateMachine", () => {
  it("starts on keydown and stops on keyup in hold mode while ignoring repeats", () => {
    const machine = new HotkeyStateMachine("hold");

    expect(machine.handleKeyDown()).toBe("start");
    expect(machine.getState().isRecording).toBe(true);

    // OS auto-repeat keydown events while holding must do nothing
    expect(machine.handleKeyDown()).toBe("noop");
    expect(machine.handleKeyDown()).toBe("noop");

    expect(machine.handleKeyUp()).toBe("stop");
    expect(machine.getState().isRecording).toBe(false);

    expect(machine.handleKeyUp()).toBe("noop");
  });

  it("toggles recording on successive presses in toggle mode", () => {
    const machine = new HotkeyStateMachine("toggle");

    expect(machine.handleKeyDown()).toBe("start");
    expect(machine.handleKeyDown()).toBe("noop"); // key repeat ignored
    expect(machine.handleKeyUp()).toBe("noop"); // release does not stop in toggle mode
    expect(machine.getState().isRecording).toBe(true);

    expect(machine.handleKeyDown()).toBe("stop");
    expect(machine.handleKeyUp()).toBe("noop");
    expect(machine.getState().isRecording).toBe(false);
  });

  it("clears state cleanly on reset", () => {
    const machine = new HotkeyStateMachine("hold");
    expect(machine.handleKeyDown()).toBe("start");
    machine.reset();
    expect(machine.getState().isRecording).toBe(false);
    expect(machine.handleKeyUp()).toBe("noop");
  });
});
