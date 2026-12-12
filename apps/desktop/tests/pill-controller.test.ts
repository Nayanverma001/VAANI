import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_APP_SETTINGS } from "@flow/core";
import {
  PillStateController,
  getNextQuickLanguage,
  getNextWritingStyle,
  type PillWindowHost,
} from "../src/main/pill-controller.js";
import type { PillViewState } from "../src/shared/ipc.js";

function createFakeHost() {
  const states: PillViewState[] = [];
  const showInactive = vi.fn();
  const hide = vi.fn();
  const setInteractive = vi.fn();

  const host: PillWindowHost = {
    showInactive,
    hide,
    setInteractive,
    sendState: (state) => states.push(state),
  };

  return { host, states, showInactive, hide, setInteractive };
}

describe("PillStateController", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("cycles through listening, processing, done, and hides automatically when dock is disabled", () => {
    vi.useFakeTimers();
    const fake = createFakeHost();
    const controller = new PillStateController(
      { ...DEFAULT_APP_SETTINGS, showFloatingDock: false },
      fake.host,
      {
        doneMs: 500,
        errorMs: 1000,
        exitAnimationMs: 100,
      }
    );

    controller.showListening();
    expect(fake.showInactive).toHaveBeenCalledTimes(1);
    expect(controller.getState().status).toBe("listening");

    controller.updateAudioLevel(0.75);
    expect(controller.getState().level).toBe(0.75);

    controller.showProcessing();
    expect(controller.getState().status).toBe("processing");
    expect(controller.getState().level).toBe(0);

    // Level updates outside listening state must be ignored
    controller.updateAudioLevel(0.9);
    expect(controller.getState().level).toBe(0);

    controller.showDone("Typed");
    expect(controller.getState().status).toBe("done");
    expect(controller.getState().message).toBe("Typed");

    // Advances past doneMs -> transitions to idle, then exitAnimationMs -> hides OS window
    vi.advanceTimersByTime(500);
    expect(controller.getState().status).toBe("idle");
    expect(fake.hide).not.toHaveBeenCalled();

    vi.advanceTimersByTime(100);
    expect(fake.hide).toHaveBeenCalledTimes(1);
    controller.dispose();
  });

  it("keeps the floating dock visible and click-through when showFloatingDock is true", () => {
    vi.useFakeTimers();
    const fake = createFakeHost();
    const controller = new PillStateController(
      { ...DEFAULT_APP_SETTINGS, showFloatingDock: true },
      fake.host,
      { doneMs: 500, errorMs: 1000, exitAnimationMs: 100 }
    );

    expect(fake.showInactive).toHaveBeenCalledTimes(1);
    expect(fake.setInteractive).toHaveBeenCalledWith(false);

    controller.showDone("Typed");
    vi.advanceTimersByTime(650);
    expect(controller.getState().status).toBe("idle");
    expect(fake.hide).not.toHaveBeenCalled();
    controller.dispose();
  });

  it("shows error state and cancels previous hide timers when starting a new dictation", () => {
    vi.useFakeTimers();
    const fake = createFakeHost();
    const controller = new PillStateController(DEFAULT_APP_SETTINGS, fake.host, {
      doneMs: 500,
      errorMs: 1000,
      exitAnimationMs: 100,
    });

    controller.showError("No internet connection");
    expect(controller.getState().status).toBe("error");
    expect(controller.getState().message).toBe("No internet connection");

    // User immediately triggers a fresh recording before error timer expires
    vi.advanceTimersByTime(400);
    controller.showListening();
    vi.advanceTimersByTime(1500);

    // Must remain listening and never hide prematurely
    expect(controller.getState().status).toBe("listening");
    expect(fake.hide).not.toHaveBeenCalled();
    controller.dispose();
  });

  it("cycles quick language presets and writing styles cleanly", () => {
    const step1 = getNextQuickLanguage({ outputLanguage: "en", outputScript: "native" });
    expect(step1).toEqual({ outputLanguage: "hi", outputScript: "roman" });

    const step2 = getNextQuickLanguage(step1);
    expect(step2).toEqual({ outputLanguage: "hi", outputScript: "native" });

    expect(getNextWritingStyle("casual")).toBe("formal");
    expect(getNextWritingStyle("exact")).toBe("casual");
  });
});
