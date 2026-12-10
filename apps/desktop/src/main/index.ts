import path from "node:path";
import electron from "electron";
import { APP_NAME, type AppSettings } from "@flow/core";
import { FlowDatabase } from "./db.js";
import { loadLocalEnv } from "./env.js";
import { createElectronHotkeyService } from "./hotkey.js";
import type { HotkeyService } from "./hotkey-service.js";
import { createElectronTextInserter } from "./inserter.js";
import type { TextInserterService } from "./inserter-service.js";
import {
  broadcastHotkeyStatus,
  broadcastSettings,
  broadcastUndoNotice,
  registerIpcHandlers,
  sendRecordingCommand,
} from "./ipc.js";
import { createElectronSecretStore } from "./keychain.js";
import { createTrayController, type TrayController } from "./tray.js";
import { createMainWindow, type MainWindowController } from "./windows.js";

const { app, globalShortcut, session } = electron;

// Ensure userData lives in a clean "Flow" folder rather than "@flow/desktop"
app.setName(APP_NAME);

const UNDO_SHORTCUT = "CommandOrControl+Alt+Z";

let db: FlowDatabase | null = null;
let tray: TrayController | null = null;
let mainWindow: MainWindowController | null = null;
let hotkeyService: HotkeyService | null = null;
let inserter: TextInserterService | null = null;

// Prevent multiple instances so only one tray icon and hotkey manager runs
const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    mainWindow?.showAndFocus();
  });

  app.whenReady().then(() => {
    // Load optional local .env in development so keys in .env work out of the box
    loadLocalEnv([process.cwd(), app.getAppPath()]);

    // Allow microphone capture inside Flow's own renderer windows
    session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
      callback(permission === "media");
    });
    session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
      return permission === "media";
    });

    const dbPath = path.join(app.getPath("userData"), "flow.sqlite");
    db = new FlowDatabase(dbPath);
    const secrets = createElectronSecretStore(db);
    inserter = createElectronTextInserter();

    mainWindow = createMainWindow();
    const initialSettings = db.getSettings();

    hotkeyService = createElectronHotkeyService(initialSettings, {
      onRecordingCommand: (command) => {
        if (mainWindow) {
          sendRecordingCommand(mainWindow.getWindow(), command);
        }
      },
      onStatusChanged: (status) => {
        if (mainWindow) {
          broadcastHotkeyStatus(mainWindow.getWindow(), status);
        }
      },
    });
    hotkeyService.start();

    const triggerUndo = (): void => {
      if (!inserter) return;
      void inserter.undoLastInsertion().then((result) => {
        if (mainWindow) {
          broadcastUndoNotice(mainWindow.getWindow(), result);
        }
      });
    };

    // Register non-conflicting global Undo shortcut (Ctrl+Alt+Z / Cmd+Alt+Z)
    try {
      globalShortcut.register(UNDO_SHORTCUT, triggerUndo);
    } catch {
      // Ignore if OS shortcut slot is already claimed by another app
    }

    const syncAfterSettingsChange = (nextSettings: AppSettings): void => {
      tray?.refresh(nextSettings);
      hotkeyService?.applySettings(nextSettings);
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
      onUndoLast: triggerUndo,
      onOpenWindow: () => mainWindow?.showAndFocus(),
      onQuit: () => {
        mainWindow?.markQuitting();
        app.quit();
      },
    });

    registerIpcHandlers({
      db,
      secrets,
      hotkeyService,
      inserter,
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
    globalShortcut.unregisterAll();
    inserter?.dispose();
    hotkeyService?.stop();
    tray?.destroy();
    db?.close();
  });

  // Keep running in the tray when all windows are closed on Windows/macOS
  app.on("window-all-closed", () => {
    // Quit happens explicitly via tray menu or Cmd+Q
  });
}
