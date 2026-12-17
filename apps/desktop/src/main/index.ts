import path from "node:path";
import electron from "electron";
import { APP_NAME, type ActiveWindowInfo, type AppSettings } from "@flow/core";
import { ActiveWindowService } from "./active-window.js";
import { FlowDatabase } from "./db.js";
import { loadLocalEnv } from "./env.js";
import {
  createElectronHotkeyService,
  createSharedElectronHookAdapter,
} from "./hotkey.js";
import type { HotkeyService } from "./hotkey-service.js";
import {
  createElectronClipboardAdapter,
  createElectronKeyboardAdapter,
  createElectronTextInserter,
} from "./inserter.js";
import type { TextInserterService } from "./inserter-service.js";
import { SamjhaoHotkeyService } from "./samjhao-hotkey-service.js";
import { SelectionReader } from "./selection-reader.js";
import {
  broadcastHotkeyStatus,
  broadcastSettings,
  broadcastUndoNotice,
  registerIpcHandlers,
  sendRecordingCommand,
} from "./ipc.js";
import { createElectronSecretStore } from "./keychain.js";
import { PillStateController } from "./pill-controller.js";
import { buildLoginItemOptions, shouldStartHidden } from "./readiness.js";
import { createTrayController, type TrayController } from "./tray.js";
import {
  createMainWindow,
  createPillWindow,
  type MainWindowController,
  type PillWindowController,
} from "./windows.js";

const { app, globalShortcut, session } = electron;

// Ensure userData lives in a clean "Flow" folder rather than "@flow/desktop"
app.setName(APP_NAME);

const UNDO_SHORTCUT = "CommandOrControl+Alt+Z";

let db: FlowDatabase | null = null;
let tray: TrayController | null = null;
let mainWindow: MainWindowController | null = null;
let pillWindow: PillWindowController | null = null;
let hotkeyService: HotkeyService | null = null;
let samjhaoHotkeyService: SamjhaoHotkeyService | null = null;
let inserter: TextInserterService | null = null;
let pillController: PillStateController | null = null;

// Prevent multiple instances so only one tray icon and hotkey manager runs
const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    mainWindow?.showAndFocus();
  });

  app.whenReady().then(() => {
    // Load optional local .env only during development so packaged builds stay clean
    if (!app.isPackaged) {
      loadLocalEnv([process.cwd(), app.getAppPath()]);
    }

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
    const activeWindow = new ActiveWindowService();
    let capturedWindowPromise: Promise<ActiveWindowInfo | undefined> =
      Promise.resolve(undefined);

    const startHidden = shouldStartHidden(
      process.argv,
      process.platform,
      app.isPackaged ? Boolean(app.getLoginItemSettings().wasOpenedAtLogin) : false
    );

    mainWindow = createMainWindow({ startHidden });
    pillWindow = createPillWindow();

    const applyLoginItemSetting = (openAtLogin: boolean): void => {
      if (!app.isPackaged) return;
      try {
        app.setLoginItemSettings(buildLoginItemOptions(openAtLogin, process.platform));
      } catch {
        // Ignore if OS policy blocks login items
      }
    };

    const initialSettings = db.getSettings();
    applyLoginItemSetting(initialSettings.launchAtLogin);
    pillController = new PillStateController(initialSettings, pillWindow);

    const sharedHook = createSharedElectronHookAdapter();

    hotkeyService = createElectronHotkeyService(
      initialSettings,
      {
        onRecordingCommand: (command) => {
          if (command.action === "start") {
            capturedWindowPromise = activeWindow.capture({
              preferExternal: command.source === "hotkey",
            });
            pillController?.showListening();
          }
          if (mainWindow) {
            sendRecordingCommand(mainWindow.getWindow(), command);
          }
        },
        onStatusChanged: (status) => {
          if (mainWindow) {
            broadcastHotkeyStatus(mainWindow.getWindow(), status);
          }
        },
      },
      sharedHook
    );
    hotkeyService.start();

    const selectionReader = new SelectionReader(
      createElectronClipboardAdapter(),
      createElectronKeyboardAdapter(),
      process.platform
    );

    samjhaoHotkeyService = new SamjhaoHotkeyService(
      initialSettings,
      sharedHook.createConsumerAdapter(),
      {
        isAccessibilityTrusted: sharedHook.isAccessibilityTrusted,
        onTrigger: ({ waitForModifiersReleased }) => {
          void (async () => {
            const targetWindow = await activeWindow.capture({ preferExternal: true });
            const selection = await selectionReader.read({
              activeWindow: targetWindow,
              waitForModifiersReleased: () => waitForModifiersReleased(260),
            });
            if (!app.isPackaged) {
              const count = selection.status === "ok" ? selection.text.length : 0;
              console.info(
                `[Samjhao] selection read: ${count} chars (status=${selection.status})`
              );
            }
          })();
        },
      }
    );
    samjhaoHotkeyService.start();

    const triggerUndo = (): void => {
      if (!inserter) return;
      void inserter.undoLastInsertion().then((result) => {
        if (result.ok) {
          pillController?.showDone("Undone");
        }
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
      samjhaoHotkeyService?.applySettings(nextSettings);
      pillController?.syncSettings(nextSettings);
      applyLoginItemSetting(nextSettings.launchAtLogin);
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
        pillWindow?.markQuitting();
        app.quit();
      },
    });

    registerIpcHandlers({
      db,
      secrets,
      hotkeyService,
      inserter,
      pillController,
      activeWindow,
      getCapturedRecordingWindow: async () => {
        const captured = await capturedWindowPromise;
        return captured ?? (await activeWindow.capture({ preferExternal: true }));
      },
      getMainWindow: () => mainWindow!.getWindow(),
      showMainWindow: () => mainWindow?.showAndFocus(),
      onSettingsUpdated: syncAfterSettingsChange,
    });

    app.on("activate", () => {
      mainWindow?.showAndFocus();
    });
  });

  app.on("before-quit", () => {
    mainWindow?.markQuitting();
    pillWindow?.markQuitting();
  });

  app.on("will-quit", () => {
    globalShortcut.unregisterAll();
    pillController?.dispose();
    inserter?.dispose();
    samjhaoHotkeyService?.stop();
    hotkeyService?.stop();
    tray?.destroy();
    db?.close();
  });

  // Keep running in the tray when all windows are closed on Windows/macOS
  app.on("window-all-closed", () => {
    // Quit happens explicitly via tray menu or Cmd+Q
  });
}
