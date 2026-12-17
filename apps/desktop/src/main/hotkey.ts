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
 * Creates a reference-counted GlobalHookAdapter over the single uiohook-napi daemon
 * so Dictation and Samjhao combo listeners can share one OS hook cleanly without conflict.
 */
export function createSharedElectronHookAdapter(): {
  createConsumerAdapter(): GlobalHookAdapter;
  onMouseDown(listener: () => void): () => void;
  isAccessibilityTrusted(): boolean;
} {
  const downListeners = new Set<(keycode: number) => void>();
  const upListeners = new Set<(keycode: number) => void>();
  const mouseDownListeners = new Set<() => void>();
  let activeConsumers = 0;
  let hookStarted = false;
  let mouseAttached = false;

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

  const onMouseDownEvent = (): void => {
    for (const listener of mouseDownListeners) {
      listener();
    }
  };

  const syncMouseHook = (): void => {
    if (!hookStarted) return;
    if (mouseDownListeners.size > 0 && !mouseAttached) {
      uIOhook.on("mousedown", onMouseDownEvent);
      mouseAttached = true;
    } else if (mouseDownListeners.size === 0 && mouseAttached) {
      uIOhook.off("mousedown", onMouseDownEvent);
      mouseAttached = false;
    }
  };

  const syncHookLifecycle = (): void => {
    const needed = activeConsumers > 0 || mouseDownListeners.size > 0;
    if (needed && !hookStarted) {
      uIOhook.on("keydown", onKeyDown);
      uIOhook.on("keyup", onKeyUp);
      if (mouseDownListeners.size > 0) {
        uIOhook.on("mousedown", onMouseDownEvent);
        mouseAttached = true;
      }
      uIOhook.start();
      hookStarted = true;
    } else if (!needed && hookStarted) {
      uIOhook.off("keydown", onKeyDown);
      uIOhook.off("keyup", onKeyUp);
      if (mouseAttached) {
        uIOhook.off("mousedown", onMouseDownEvent);
        mouseAttached = false;
      }
      uIOhook.stop();
      hookStarted = false;
    } else {
      syncMouseHook();
    }
  };

  const attach = (): void => {
    activeConsumers += 1;
    syncHookLifecycle();
  };

  const detach = (): void => {
    if (activeConsumers <= 0) return;
    activeConsumers -= 1;
    syncHookLifecycle();
  };

  return {
    createConsumerAdapter(): GlobalHookAdapter {
      let downFn: ((keycode: number) => void) | null = null;
      let upFn: ((keycode: number) => void) | null = null;
      let started = false;

      return {
        onKeyDown: (listener) => {
          downFn = listener;
          downListeners.add(listener);
        },
        onKeyUp: (listener) => {
          upFn = listener;
          upListeners.add(listener);
        },
        start: () => {
          if (started) return;
          attach();
          started = true;
        },
        stop: () => {
          if (downFn) {
            downListeners.delete(downFn);
            downFn = null;
          }
          if (upFn) {
            upListeners.delete(upFn);
            upFn = null;
          }
          if (started) {
            started = false;
            detach();
          }
        },
      };
    },
    onMouseDown: (listener) => {
      mouseDownListeners.add(listener);
      syncHookLifecycle();
      return () => {
        mouseDownListeners.delete(listener);
        syncHookLifecycle();
      };
    },
    isAccessibilityTrusted: () => {
      if (process.platform !== "darwin") {
        return true;
      }
      return systemPreferences.isTrustedAccessibilityClient(false);
    },
  };
}

/**
 * Creates a GlobalHotkeyService backed by uiohook-napi and Electron's macOS Accessibility check.
 */
export function createElectronHotkeyService(
  initialSettings: Pick<AppSettings, "hotkey" | "hotkeyMode">,
  callbacks: Omit<HotkeyServiceCallbacks, "isAccessibilityTrusted">,
  shared?: ReturnType<typeof createSharedElectronHookAdapter>
): HotkeyService {
  const manager = shared ?? createSharedElectronHookAdapter();

  return new HotkeyService(initialSettings, manager.createConsumerAdapter(), {
    ...callbacks,
    isAccessibilityTrusted: manager.isAccessibilityTrusted,
  });
}
