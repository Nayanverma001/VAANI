import { existsSync } from "node:fs";
import path from "node:path";
import electron, { type BrowserWindow as BrowserWindowType } from "electron";
import { BRAND_NAME } from "@flow/core";
import {
  IPC_CHANNELS,
  type MeetingViewState,
  type PillViewState,
  type SamjhaoStreamChunkEvent,
  type SamjhaoViewState,
} from "../shared/ipc.js";
import type { MeetingOverlayHost } from "./meeting/meeting-controller.js";
import type { PillWindowHost } from "./pill-controller.js";
import {
  computeSamjhaoBounds,
  type SamjhaoWindowHost,
  type ScreenPoint,
  type ScreenRect,
} from "./samjhao-controller.js";

const { BrowserWindow, globalShortcut, screen, shell } = electron;

const PILL_WIDTH = 460;
const PILL_HEIGHT = 120;
const PILL_BOTTOM_MARGIN = 16;

const SAMJHAO_CARD_WIDTH = 384;
const SAMJHAO_INITIAL_HEIGHT = 240;
const SAMJHAO_MIN_HEIGHT = 72;
const SAMJHAO_MAX_HEIGHT = 364;

const MEETING_OVERLAY_WIDTH = 420;
const MEETING_OVERLAY_INITIAL_HEIGHT = 210;
const MEETING_OVERLAY_MIN_HEIGHT = 48;
const MEETING_OVERLAY_MAX_HEIGHT = 420;

function clampMoveRect(
  prev: ScreenRect,
  workArea: ScreenRect,
  dx: number,
  dy: number,
  edgePad = 8
): ScreenRect {
  const minX = workArea.x + edgePad;
  const maxX = Math.max(minX, workArea.x + workArea.width - prev.width - edgePad);
  const minY = workArea.y + edgePad;
  const maxY = Math.max(minY, workArea.y + workArea.height - prev.height - edgePad);

  return {
    x: Math.round(Math.min(maxX, Math.max(minX, prev.x + dx))),
    y: Math.round(Math.min(maxY, Math.max(minY, prev.y + dy))),
    width: prev.width,
    height: prev.height,
  };
}

export interface MainWindowController {
  getWindow(): BrowserWindowType;
  showAndFocus(): void;
  markQuitting(): void;
}

export interface PillWindowController extends PillWindowHost {
  getWindow(): BrowserWindowType;
  markQuitting(): void;
}

export interface SamjhaoWindowController extends SamjhaoWindowHost {
  getWindow(): BrowserWindowType;
  containsScreenPoint(point: ScreenPoint): boolean;
  markQuitting(): void;
}

export interface MeetingOverlayWindowController extends MeetingOverlayHost {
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

/**
 * Creates the non-focusing floating Samjhao card window anchored near the active selection/cursor.
 */
export function createSamjhaoWindow(): SamjhaoWindowController {
  let isQuitting = false;
  let lastAnchor: ScreenPoint = { x: 400, y: 300 };
  let currentHeight = SAMJHAO_INITIAL_HEIGHT;
  let userMovedManually = false;
  let placedAboveAnchor = false;
  let escRegistered = false;

  const win = new BrowserWindow({
    width: SAMJHAO_CARD_WIDTH,
    height: SAMJHAO_INITIAL_HEIGHT,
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

  const unregisterEsc = (): void => {
    if (!escRegistered) return;
    try {
      globalShortcut.unregister("Escape");
    } catch {
      // Ignore if OS shortcut was already released
    }
    escRegistered = false;
  };

  win.on("close", (event) => {
    if (!isQuitting) {
      event.preventDefault();
      unregisterEsc();
      win.hide();
    }
  });

  const devUrl = process.env["ELECTRON_RENDERER_URL"]?.replace(/\/$/, "");
  if (devUrl) {
    void win.loadURL(`${devUrl}/samjhao.html`);
  } else {
    void win.loadFile(path.join(__dirname, "../renderer/samjhao.html"));
  }

  return {
    getWindow: () => win,
    showAtAnchor: (anchor: ScreenPoint) => {
      if (win.isDestroyed()) return;
      lastAnchor = anchor;
      userMovedManually = false;
      const display = screen.getDisplayNearestPoint(anchor);
      const bounds = computeSamjhaoBounds({
        anchor,
        workArea: display.workArea,
        cardWidth: SAMJHAO_CARD_WIDTH,
        cardHeight: currentHeight,
      });
      placedAboveAnchor = bounds.y < anchor.y;
      win.setBounds(bounds);
      win.setAlwaysOnTop(true, "screen-saver");
      if (!win.isVisible()) {
        win.showInactive();
      }
    },
    hide: () => {
      unregisterEsc();
      if (!win.isDestroyed() && win.isVisible()) {
        win.hide();
      }
    },
    isVisible: () => !win.isDestroyed() && win.isVisible(),
    containsScreenPoint: (point: ScreenPoint) => {
      if (win.isDestroyed() || !win.isVisible()) return false;
      const b = win.getBounds();
      return (
        point.x >= b.x &&
        point.x <= b.x + b.width &&
        point.y >= b.y &&
        point.y <= b.y + b.height
      );
    },
    setContentHeight: (heightPx: number) => {
      if (win.isDestroyed()) return;
      const nextHeight = Math.max(
        SAMJHAO_MIN_HEIGHT,
        Math.min(SAMJHAO_MAX_HEIGHT, Math.round(heightPx))
      );
      if (Math.abs(nextHeight - currentHeight) < 2) return;

      const prevBounds = win.getBounds();
      const display = screen.getDisplayNearestPoint({
        x: prevBounds.x,
        y: prevBounds.y,
      });
      const workArea = display.workArea;
      const edgePad = 12;
      currentHeight = nextHeight;

      let nextX = prevBounds.x;
      let nextY = prevBounds.y;

      if (!userMovedManually) {
        if (placedAboveAnchor) {
          nextY = prevBounds.y + prevBounds.height - nextHeight;
        } else {
          const recomputed = computeSamjhaoBounds({
            anchor: lastAnchor,
            workArea,
            cardWidth: SAMJHAO_CARD_WIDTH,
            cardHeight: nextHeight,
          });
          nextX = recomputed.x;
          nextY = recomputed.y;
          placedAboveAnchor = recomputed.y < lastAnchor.y;
        }
      }

      const minY = workArea.y + edgePad;
      const maxY = Math.max(minY, workArea.y + workArea.height - nextHeight - edgePad);
      const clampedY = Math.round(Math.min(maxY, Math.max(minY, nextY)));

      win.setBounds({
        x: nextX,
        y: clampedY,
        width: SAMJHAO_CARD_WIDTH,
        height: nextHeight,
      });
    },
    moveBy: (dx: number, dy: number) => {
      if (win.isDestroyed() || !Number.isFinite(dx) || !Number.isFinite(dy)) return;
      userMovedManually = true;
      const prev = win.getBounds();
      const display = screen.getDisplayNearestPoint({ x: prev.x, y: prev.y });
      win.setBounds(clampMoveRect(prev, display.workArea, dx, dy));
    },
    sendState: (state: SamjhaoViewState) => {
      if (!win.isDestroyed()) {
        win.webContents.send(IPC_CHANNELS.SAMJHAO_STATE_CHANGED, state);
      }
    },
    sendChunk: (chunk: SamjhaoStreamChunkEvent) => {
      if (!win.isDestroyed()) {
        win.webContents.send(IPC_CHANNELS.SAMJHAO_CHUNK, chunk);
      }
    },
    registerEscShortcut: (onEsc: () => void) => {
      if (escRegistered) return;
      try {
        escRegistered = globalShortcut.register("Escape", onEsc);
      } catch {
        escRegistered = false;
      }
    },
    unregisterEscShortcut: unregisterEsc,
    markQuitting: () => {
      isQuitting = true;
      unregisterEsc();
      if (!win.isDestroyed()) {
        win.setClosable(true);
      }
    },
  };
}

/**
 * Creates the movable, collapsible, non-focusing live Meeting captions overlay window.
 */
export function createMeetingOverlayWindow(): MeetingOverlayWindowController {
  let isQuitting = false;
  let currentHeight = MEETING_OVERLAY_INITIAL_HEIGHT;
  let userMovedManually = false;

  const win = new BrowserWindow({
    width: MEETING_OVERLAY_WIDTH,
    height: MEETING_OVERLAY_INITIAL_HEIGHT,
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

  const devUrl = process.env["ELECTRON_RENDERER_URL"]?.replace(/\/$/, "");
  if (devUrl) {
    void win.loadURL(`${devUrl}/meeting-overlay.html`);
  } else {
    void win.loadFile(path.join(__dirname, "../renderer/meeting-overlay.html"));
  }

  return {
    getWindow: () => win,
    showOverlay: () => {
      if (win.isDestroyed()) return;
      if (!userMovedManually) {
        const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
        const { x, y, width } = display.workArea;
        win.setBounds({
          x: Math.round(x + width - MEETING_OVERLAY_WIDTH - 20),
          y: Math.round(y + 20),
          width: MEETING_OVERLAY_WIDTH,
          height: currentHeight,
        });
      }
      win.setAlwaysOnTop(true, "screen-saver");
      if (!win.isVisible()) {
        win.showInactive();
      }
    },
    hide: () => {
      if (!win.isDestroyed() && win.isVisible()) {
        win.hide();
      }
    },
    isVisible: () => !win.isDestroyed() && win.isVisible(),
    setContentHeight: (heightPx: number) => {
      if (win.isDestroyed() || !Number.isFinite(heightPx)) return;
      const nextHeight = Math.max(
        MEETING_OVERLAY_MIN_HEIGHT,
        Math.min(MEETING_OVERLAY_MAX_HEIGHT, Math.round(heightPx))
      );
      if (Math.abs(nextHeight - currentHeight) < 2) return;
      currentHeight = nextHeight;

      const prev = win.getBounds();
      const display = screen.getDisplayNearestPoint({ x: prev.x, y: prev.y });
      const workArea = display.workArea;
      const maxY = Math.max(workArea.y + 8, workArea.y + workArea.height - nextHeight - 8);
      win.setBounds({
        x: prev.x,
        y: Math.round(Math.min(maxY, Math.max(workArea.y + 8, prev.y))),
        width: MEETING_OVERLAY_WIDTH,
        height: nextHeight,
      });
    },
    moveBy: (dx: number, dy: number) => {
      if (win.isDestroyed() || !Number.isFinite(dx) || !Number.isFinite(dy)) return;
      userMovedManually = true;
      const prev = win.getBounds();
      const display = screen.getDisplayNearestPoint({ x: prev.x, y: prev.y });
      win.setBounds(clampMoveRect(prev, display.workArea, dx, dy));
    },
    sendState: (state: MeetingViewState) => {
      if (!win.isDestroyed()) {
        win.webContents.send(IPC_CHANNELS.MEETING_STATE_CHANGED, state);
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
