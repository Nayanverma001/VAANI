import { existsSync } from "node:fs";
import path from "node:path";
import electron, { type BrowserWindow as BrowserWindowType } from "electron";
import { BRAND_NAME } from "@flow/core";
import { IPC_CHANNELS, type PillViewState } from "../shared/ipc.js";
import type { PillWindowHost } from "./pill-controller.js";

const { BrowserWindow, screen, shell } = electron;

const PILL_WIDTH = 460;
const PILL_HEIGHT = 120;
const PILL_BOTTOM_MARGIN = 16;

export interface MainWindowController {
  getWindow(): BrowserWindowType;
  showAndFocus(): void;
  markQuitting(): void;
}

export interface PillWindowController extends PillWindowHost {
  getWindow(): BrowserWindowType;
  markQuitting(): void;
}

/**
 * Creates the main desktop window and hides it to the system tray on close
 * so dictation stays ready in the background until the user explicitly quits.
 */
export function createMainWindow(options?: {
  startHidden?: boolean;
}): MainWindowController {
  let isQuitting = false;

  const iconCandidate = path.join(__dirname, "../../assets/icon.png");
  const windowIcon = existsSync(iconCandidate) ? iconCandidate : undefined;

  const win = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 860,
    minHeight: 600,
    show: false,
    title: BRAND_NAME,
    ...(windowIcon ? { icon: windowIcon } : {}),
    autoHideMenuBar: true,
    backgroundColor: "#050507",
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // Keep mic recording and WebAudio active even when hidden to the tray
      backgroundThrottling: false,
    },
  });

  win.once("ready-to-show", () => {
    if (!options?.startHidden) {
      win.show();
    }
  });

  // Hide to tray instead of quitting unless user chose Quit from tray / OS
  win.on("close", (event) => {
    if (!isQuitting) {
      event.preventDefault();
      win.hide();
    }
  });

  // Open external links in the default system browser instead of inside Electron
  win.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: "deny" };
  });

  const devUrl = process.env["ELECTRON_RENDERER_URL"]?.replace(/\/$/, "");
  if (devUrl) {
    void win.loadURL(`${devUrl}/index.html`);
  } else {
    void win.loadFile(path.join(__dirname, "../renderer/index.html"));
  }

  return {
    getWindow: () => win,
    showAndFocus: () => {
      if (win.isMinimized()) {
        win.restore();
      }
      win.show();
      win.focus();
    },
    markQuitting: () => {
      isQuitting = true;
    },
  };
}

/**
 * Creates a transparent, non-focusing floating pill window anchored near the bottom center
 * of the active display so the user's typing cursor never loses focus.
 */
export function createPillWindow(): PillWindowController {
  let isQuitting = false;

  const win = new BrowserWindow({
    width: PILL_WIDTH,
    height: PILL_HEIGHT,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    closable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    focusable: false,
    hasShadow: false,
    ...(process.platform === "darwin" ? { type: "panel" } : {}),
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  if (process.platform === "darwin") {
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }

  win.on("close", (event) => {
    if (!isQuitting) {
      event.preventDefault();
      win.hide();
    }
  });

  const positionAtBottomCenter = (): void => {
    const cursorPoint = screen.getCursorScreenPoint();
    const display = screen.getDisplayNearestPoint(cursorPoint);
    const { x, y, width, height } = display.workArea;
    const targetX = Math.round(x + (width - PILL_WIDTH) / 2);
    const targetY = Math.round(y + height - PILL_HEIGHT - PILL_BOTTOM_MARGIN);
    win.setBounds({ x: targetX, y: targetY, width: PILL_WIDTH, height: PILL_HEIGHT });
  };

  let interactiveMode = false;

  const applyInteractiveFlag = (): void => {
    if (!win.isDestroyed()) {
      win.setIgnoreMouseEvents(!interactiveMode, { forward: true });
    }
  };

  // Transparent background remains click-through unless hovering directly over the pill
  win.once("ready-to-show", applyInteractiveFlag);
  applyInteractiveFlag();

  const devUrl = process.env["ELECTRON_RENDERER_URL"]?.replace(/\/$/, "");
  if (devUrl) {
    void win.loadURL(`${devUrl}/pill.html`);
  } else {
    void win.loadFile(path.join(__dirname, "../renderer/pill.html"));
  }

  return {
    getWindow: () => win,
    showInactive: () => {
      if (win.isDestroyed()) return;
      positionAtBottomCenter();
      win.setAlwaysOnTop(true, "screen-saver");
      applyInteractiveFlag();
      if (!win.isVisible()) {
        win.showInactive();
      }
    },
    hide: () => {
      if (!win.isDestroyed() && win.isVisible()) {
        win.hide();
      }
    },
    setInteractive: (interactive: boolean) => {
      interactiveMode = interactive;
      applyInteractiveFlag();
    },
    sendState: (state: PillViewState) => {
      if (!win.isDestroyed()) {
        win.webContents.send(IPC_CHANNELS.PILL_STATE_CHANGED, state);
      }
    },
    markQuitting: () => {
      isQuitting = true;
      if (!win.isDestroyed()) {
        win.setClosable(true);
      }
    },
  };
}
