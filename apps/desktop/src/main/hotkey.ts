import electron from "electron";
import koffi from "koffi";
import uiohookPkg from "uiohook-napi";
import type { AppSettings } from "@flow/core";
import {
  HotkeyService,
  type GlobalHookAdapter,
  type HookModifierFlags,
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
  const downListeners = new Set<
    (keycode: number, modifiers?: HookModifierFlags) => void
  >();
  const upListeners = new Set<
    (keycode: number, modifiers?: HookModifierFlags) => void
  >();
  const mouseDownListeners = new Set<() => void>();
  let activeConsumers = 0;
  let hookStarted = false;
  let mouseAttached = false;

  const extractFlags = (event: {
    altKey?: boolean;
    ctrlKey?: boolean;
    shiftKey?: boolean;
    metaKey?: boolean;
  }): HookModifierFlags => ({
    alt: Boolean(event.altKey),
    ctrl: Boolean(event.ctrlKey),
    shift: Boolean(event.shiftKey),
    meta: Boolean(event.metaKey),
  });

  const onKeyDown = (event: {
    keycode: number;
    altKey?: boolean;
    ctrlKey?: boolean;
    shiftKey?: boolean;
    metaKey?: boolean;
  }): void => {
    const flags = extractFlags(event);
    for (const listener of downListeners) {
      listener(event.keycode, flags);
    }
  };

  const onKeyUp = (event: {
    keycode: number;
    altKey?: boolean;
    ctrlKey?: boolean;
    shiftKey?: boolean;
    metaKey?: boolean;
  }): void => {
    const flags = extractFlags(event);
    for (const listener of upListeners) {
      listener(event.keycode, flags);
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
      let downFn: ((keycode: number, modifiers?: HookModifierFlags) => void) | null =
        null;
      let upFn: ((keycode: number, modifiers?: HookModifierFlags) => void) | null =
        null;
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
 * Probes live Windows physical/logical modifier states via GetAsyncKeyState so missed
 * OS hook keyup events (across UAC/Alt+Tab) can never leave stuck modifiers.
 */
export function createWin32LiveModifiersReader(
  platform = process.platform
): (() => HookModifierFlags) | undefined {
  if (platform !== "win32") return undefined;
  try {
    const user32 = koffi.load("user32.dll");
    const getAsyncKeyState = user32.func("short __stdcall GetAsyncKeyState(int vKey)");
    const isDown = (vk: number): boolean => (getAsyncKeyState(vk) & 0x8000) !== 0;
    return () => ({
      alt: isDown(0x12) || isDown(0xa4) || isDown(0xa5),
      ctrl: isDown(0x11) || isDown(0xa2) || isDown(0xa3),
      shift: isDown(0x10) || isDown(0xa0) || isDown(0xa1),
      meta: isDown(0x5b) || isDown(0x5c),
    });
  } catch {
    return undefined;
  }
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
