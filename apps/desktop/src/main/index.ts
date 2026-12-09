import path from "node:path";
import electron from "electron";
import { APP_NAME, type AppSettings } from "@flow/core";
import { FlowDatabase } from "./db.js";
import { broadcastSettings, registerIpcHandlers } from "./ipc.js";
import { createElectronSecretStore } from "./keychain.js";
import { createTrayController, type TrayController } from "./tray.js";
import { createMainWindow, type MainWindowController } from "./windows.js";

const { app } = electron;

// Ensure userData lives in a clean "Flow" folder rather than "@flow/desktop"
app.setName(APP_NAME);

let db: FlowDatabase | null = null;
let tray: TrayController | null = null;
let mainWindow: MainWindowController | null = null;

// Prevent multiple instances so only one tray icon and hotkey manager runs
const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    mainWindow?.showAndFocus();
  });

  app.whenReady().then(() => {
    const dbPath = path.join(app.getPath("userData"), "flow.sqlite");
    db = new FlowDatabase(dbPath);
    const secrets = createElectronSecretStore(db);

    mainWindow = createMainWindow();

    const syncAfterSettingsChange = (nextSettings: AppSettings): void => {
      tray?.refresh(nextSettings);
      if (app.isPackaged) {
        app.setLoginItemSettings({ openAtLogin: nextSettings.launchAtLogin });
      }
    };

    tray = createTrayController({
      getSettings: () => db!.getSettings(),
      onUpdateSettings: (patch) => {
        if (!db || !mainWindow) return;
        const updated = db.updateSettings(patch);
        syncAfterSettingsChange(updated);
        broadcastSettings(mainWindow.getWindow(), updated);
      },
      onOpenWindow: () => mainWindow?.showAndFocus(),
      onQuit: () => {
        mainWindow?.markQuitting();
        app.quit();
      },
    });

    registerIpcHandlers({
      db,
      secrets,
      getMainWindow: () => mainWindow!.getWindow(),
      onSettingsUpdated: syncAfterSettingsChange,
    });

    app.on("activate", () => {
      mainWindow?.showAndFocus();
    });
  });

  app.on("before-quit", () => {
    mainWindow?.markQuitting();
  });

  app.on("will-quit", () => {
    tray?.destroy();
    db?.close();
  });

  // Keep running in the tray when all windows are closed on Windows/macOS
  app.on("window-all-closed", () => {
    // Quit happens explicitly via tray menu or Cmd+Q
  });
}
