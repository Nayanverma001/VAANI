import electron from "electron";
import uiohookPkg from "uiohook-napi";
import type { AppSettings } from "@flow/core";
import {
  HotkeyService,
  type GlobalHookAdapter,
  type HotkeyServiceCallbacks,
} from "./hotkey-service.js";

const { systemPreferences } = electron;
const { uIOhook } = uiohookPkg;

/**
 * Creates a GlobalHotkeyService backed by uiohook-napi and Electron's macOS Accessibility check.
 */
export function createElectronHotkeyService(
  initialSettings: Pick<AppSettings, "hotkey" | "hotkeyMode">,
  callbacks: Omit<HotkeyServiceCallbacks, "isAccessibilityTrusted">
): HotkeyService {
  const downListeners = new Set<(keycode: number) => void>();
  const upListeners = new Set<(keycode: number) => void>();

  const onKeyDown = (event: { keycode: number }): void => {
    for (const listener of downListeners) {
      listener(event.keycode);
    }
  };

  const onKeyUp = (event: { keycode: number }): void => {
    for (const listener of upListeners) {
      listener(event.keycode);
    }
  };

  const adapter: GlobalHookAdapter = {
    onKeyDown: (listener) => {
      downListeners.add(listener);
    },
    onKeyUp: (listener) => {
      upListeners.add(listener);
    },
    start: () => {
      uIOhook.on("keydown", onKeyDown);
      uIOhook.on("keyup", onKeyUp);
      uIOhook.start();
    },
    stop: () => {
      uIOhook.off("keydown", onKeyDown);
      uIOhook.off("keyup", onKeyUp);
      uIOhook.stop();
    },
  };

  return new HotkeyService(initialSettings, adapter, {
    ...callbacks,
    isAccessibilityTrusted: () => {
      if (process.platform !== "darwin") {
        return true;
      }
      return systemPreferences.isTrustedAccessibilityClient(false);
    },
  });
}
