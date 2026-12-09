import path from "node:path";
import electron, { type BrowserWindow as BrowserWindowType } from "electron";

const { BrowserWindow, shell } = electron;
import { APP_NAME } from "@flow/core";

export interface MainWindowController {
  getWindow(): BrowserWindowType;
  showAndFocus(): void;
  markQuitting(): void;
}

/**
 * Creates the main desktop window and hides it to the system tray on close
 * so dictation stays ready in the background until the user explicitly quits.
 */
export function createMainWindow(): MainWindowController {
  let isQuitting = false;

  const win = new BrowserWindow({
    width: 980,
    height: 700,
    minWidth: 800,
    minHeight: 560,
    show: false,
    title: APP_NAME,
    autoHideMenuBar: true,
    backgroundColor: "#09090b",
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.once("ready-to-show", () => {
    win.show();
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

  const devUrl = process.env["ELECTRON_RENDERER_URL"];
  if (devUrl) {
    void win.loadURL(devUrl);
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
