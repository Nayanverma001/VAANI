import path from "node:path";
import electron from "electron";
import {
  APP_NAME,
  GeminiExplainProvider,
  GroqExplainProvider,
  ProviderError,
  type ActiveWindowInfo,
  type AppSettings,
  type ExplainProvider,
} from "@flow/core";
import { ActiveWindowService } from "./active-window.js";
import { AutocorrectService } from "./autocorrect-service.js";
import { CustomAssetsStore } from "./custom-assets.js";
import { FlowDatabase } from "./db.js";
import { loadLocalEnv } from "./env.js";
import {
  createElectronHotkeyService,
  createSharedElectronHookAdapter,
  createWin32LiveModifiersReader,
} from "./hotkey.js";
import type { HotkeyService } from "./hotkey-service.js";
import {
  createElectronClipboardAdapter,
  createElectronKeyboardAdapter,
  createElectronTextInserter,
} from "./inserter.js";
import type { TextInserterService } from "./inserter-service.js";
import { NativeLoopbackAdapter } from "./meeting/audio-loopback.js";
import { MeetingController } from "./meeting/meeting-controller.js";
import { MeetingMarkHotkeyService } from "./meeting/meeting-mark-hotkey.js";
import { SamjhaoController } from "./samjhao-controller.js";
import { SamjhaoHotkeyService } from "./samjhao-hotkey-service.js";
import { SelectionReader } from "./selection-reader.js";
import {
  broadcastAutocorrectStats,
  broadcastHotkeyStatus,
  broadcastMeetingPlayAudio,
  broadcastMeetingState,
  broadcastSamjhaoChunk,
  broadcastSamjhaoState,
  broadcastSettings,
  broadcastUndoNotice,
  registerIpcHandlers,
  sendMeetingCommand,
  sendRecordingCommand,
} from "./ipc.js";
import { createElectronSecretStore } from "./keychain.js";
import { PillStateController } from "./pill-controller.js";
import { buildLoginItemOptions, shouldStartHidden } from "./readiness.js";
import { createTrayController, type TrayController } from "./tray.js";
import {
  buildSpeechProviders,
  buildStreamingTtsClient,
  buildTextTransformProviders,
  buildTtsProviders,
  transcribeFollowUpQuestion,
} from "./transcriber.js";
import {
  createMainWindow,
  createMeetingOverlayWindow,
  createPillWindow,
  createSamjhaoWindow,
  type MainWindowController,
  type MeetingOverlayWindowController,
  type PillWindowController,
  type SamjhaoWindowController,
} from "./windows.js";

const { app, desktopCapturer, globalShortcut, protocol, session } = electron;

// Register secure local asset protocol for user-uploaded wallpapers & custom fonts
protocol.registerSchemesAsPrivileged([
  {
    scheme: "vaani-asset",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

// Keep development userData (history, settings, wallpapers, keys) completely separate from packaged builds
app.setName(app.isPackaged ? APP_NAME : `${APP_NAME} Dev`);

const UNDO_SHORTCUT = "CommandOrControl+Alt+Z";

let db: FlowDatabase | null = null;
let tray: TrayController | null = null;
let mainWindow: MainWindowController | null = null;
let pillWindow: PillWindowController | null = null;
let samjhaoWindow: SamjhaoWindowController | null = null;
let meetingOverlayWindow: MeetingOverlayWindowController | null = null;
let hotkeyService: HotkeyService | null = null;
let samjhaoHotkeyService: SamjhaoHotkeyService | null = null;
let meetingMarkHotkeyService: MeetingMarkHotkeyService | null = null;
let autocorrectService: AutocorrectService | null = null;
let inserter: TextInserterService | null = null;
let pillController: PillStateController | null = null;
let samjhaoController: SamjhaoController | null = null;
let meetingController: MeetingController | null = null;
let samjhaoOutsideClickUnsub: (() => void) | null = null;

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

    // Allow microphone, system audio loopback capture, and clipboard writes inside Vaani's own renderer windows
    session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
      callback(
        permission === "media" ||
          permission === "display-capture" ||
          permission === "clipboard-sanitized-write"
      );
    });
    session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
      return (
        permission === "media" ||
        permission === "display-capture" ||
        permission === "clipboard-sanitized-write"
      );
    });
    session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
      try {
        const sources = await desktopCapturer.getSources({ types: ["screen"] });
        const primary = sources[0];
        if (!primary) {
          callback({});
          return;
        }
        callback({ video: primary, audio: "loopback" });
      } catch {
        callback({});
      }
    });

    const dbPath = path.join(app.getPath("userData"), "flow.sqlite");
    db = new FlowDatabase(dbPath);
    const customAssets = new CustomAssetsStore(app.getPath("userData"));
    protocol.handle("vaani-asset", (request) =>
      customAssets.readProtocolResponse(request.url)
    );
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
    samjhaoWindow = createSamjhaoWindow();
    meetingOverlayWindow = createMeetingOverlayWindow();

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

    const getExplainProviders = (): ExplainProvider[] => {
      const settings = db?.getSettings();
      const geminiKey = secrets.getDecryptedKey("gemini");
      const groqKey = secrets.getDecryptedKey("groq");
      const list: ExplainProvider[] = [];

      if (settings?.providerPreference === "global") {
        if (groqKey) list.push(new GroqExplainProvider({ apiKey: groqKey }));
        if (geminiKey) list.push(new GeminiExplainProvider({ apiKey: geminiKey }));
      } else {
        if (geminiKey) list.push(new GeminiExplainProvider({ apiKey: geminiKey }));
        if (groqKey) list.push(new GroqExplainProvider({ apiKey: groqKey }));
      }
      return list;
    };

    const syncOutsideClickDismiss = (cardVisible: boolean): void => {
      if (cardVisible && !samjhaoOutsideClickUnsub) {
        samjhaoOutsideClickUnsub = sharedHook.onMouseDown(() => {
          if (!samjhaoController?.isCardOpen() || !samjhaoWindow) return;
          const cursorPoint = electron.screen.getCursorScreenPoint();
          if (!samjhaoWindow.containsScreenPoint(cursorPoint)) {
            samjhaoController.close();
          }
        });
      } else if (!cardVisible && samjhaoOutsideClickUnsub) {
        samjhaoOutsideClickUnsub();
        samjhaoOutsideClickUnsub = null;
      }
    };

    samjhaoController = new SamjhaoController({
      initialSettings,
      host: samjhaoWindow,
      getProviders: getExplainProviders,
      onCardStateBroadcast: (state) => {
        syncOutsideClickDismiss(
          state.status !== "idle" && Boolean(samjhaoWindow?.isVisible())
        );
        if (mainWindow) {
          broadcastSamjhaoState(mainWindow.getWindow(), state);
        }
      },
      onCardChunkBroadcast: (chunk) => {
        if (mainWindow) {
          broadcastSamjhaoChunk(mainWindow.getWindow(), chunk);
        }
      },
    });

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
        getLiveModifiers: createWin32LiveModifiersReader(),
        onTrigger: ({ waitForModifiersReleased }) => {
          const anchor = electron.screen.getCursorScreenPoint();
          void samjhaoController?.handleHotkeyTrigger({
            anchor,
            readSelection: async () => {
              const targetWindow = await activeWindow.capture({
                preferExternal: true,
              });
              return selectionReader.read({
                activeWindow: targetWindow,
                waitForModifiersReleased: () => waitForModifiersReleased(850),
                getHeldModifiers: () =>
                  samjhaoHotkeyService?.getHeldModifierKeycodes() ?? [],
              });
            },
          });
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

    const isMeetingActive = (): boolean => {
      const s = meetingController?.getState().status;
      return s === "live" || s === "paused" || s === "starting";
    };

    meetingController = new MeetingController({
      initialSettings,
      host: meetingOverlayWindow,
      getSpeechProviders: () => buildSpeechProviders(secrets, db?.getSettings()),
      getTextProviders: () => buildTextTransformProviders(secrets, db?.getSettings()),
      getTtsProviders: () => buildTtsProviders(secrets),
      createStreamingTts: () => buildStreamingTtsClient(secrets),
      loopbackAdapter: new NativeLoopbackAdapter(),
      onPlayAudio: (payload) => {
        if (mainWindow) {
          broadcastMeetingPlayAudio(mainWindow.getWindow(), payload);
        }
      },
      onStateBroadcast: (state) => {
        if (mainWindow) {
          broadcastMeetingState(mainWindow.getWindow(), state);
        }
        if (db) {
          const live =
            state.status === "live" ||
            state.status === "paused" ||
            state.status === "starting";
          tray?.refresh(db.getSettings(), live);
        }
      },
    });

    meetingMarkHotkeyService = new MeetingMarkHotkeyService(
      initialSettings,
      sharedHook.createConsumerAdapter(),
      {
        isMeetingActive,
        getLiveModifiers: createWin32LiveModifiersReader(),
        onMarkTriggered: () => {
          meetingController?.toggleImportant();
        },
      }
    );
    meetingMarkHotkeyService.start();

    autocorrectService = new AutocorrectService(
      initialSettings,
      sharedHook.createConsumerAdapter(),
      {
        getDictionary: () => db?.listDictionary() ?? [],
        getActiveWindow: () => activeWindow.capture({ preferExternal: false }),
        keyboard: createElectronKeyboardAdapter(),
        onStatsChanged: (stats) => {
          if (mainWindow) {
            broadcastAutocorrectStats(mainWindow.getWindow(), stats);
          }
        },
      }
    );
    autocorrectService.start();

    const syncAfterSettingsChange = (nextSettings: AppSettings): void => {
      tray?.refresh(nextSettings, isMeetingActive());
      hotkeyService?.applySettings(nextSettings);
      samjhaoHotkeyService?.applySettings(nextSettings);
      meetingMarkHotkeyService?.applySettings(nextSettings);
      autocorrectService?.applySettings(nextSettings);
      pillController?.syncSettings(nextSettings);
      samjhaoController?.syncSettings(nextSettings);
      meetingController?.syncSettings(nextSettings);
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
      onToggleMeeting: () => {
        if (!mainWindow || !meetingController || !db) return;
        if (isMeetingActive()) {
          sendMeetingCommand(mainWindow.getWindow(), { action: "stop" });
          void meetingController.stopAndSummarize();
        } else {
          const settings = db.getSettings();
          const started = meetingController.start(settings.meetingMode);
          sendMeetingCommand(mainWindow.getWindow(), {
            action: "start",
            mode: started.mode,
            loopbackMode: started.loopbackMode,
          });
        }
      },
      onOpenWindow: () => mainWindow?.showAndFocus(),
      onQuit: () => {
        mainWindow?.markQuitting();
        pillWindow?.markQuitting();
        samjhaoWindow?.markQuitting();
        meetingOverlayWindow?.markQuitting();
        app.quit();
      },
    });

    registerIpcHandlers({
      db,
      customAssets,
      secrets,
      hotkeyService,
      inserter,
      pillController,
      samjhaoController,
      samjhaoWindow,
      meetingController,
      meetingOverlayWindow,
      handleSamjhaoVoiceFollowUp: async (wavBytes, durationMs) => {
        if (!db || !samjhaoController) return;
        samjhaoController.setVoiceRecording(true);
        try {
          const question = await transcribeFollowUpQuestion(
            db,
            secrets,
            wavBytes,
            durationMs
          );
          samjhaoController.setVoiceRecording(false);
          if (!question) {
            throw new Error("Kuch sunai nahi diya — dubara bolo.");
          }
          await samjhaoController.followUp(question);
        } catch (error) {
          samjhaoController.setVoiceRecording(false);
          if (error instanceof ProviderError) {
            throw new Error(error.userMessage, { cause: error });
          }
          throw error;
        }
      },
      activeWindow,
      getCapturedRecordingWindow: async () => {
        const captured = await capturedWindowPromise;
        return captured ?? (await activeWindow.capture({ preferExternal: true }));
      },
      getMainWindow: () => mainWindow!.getWindow(),
      showMainWindow: () => mainWindow?.showAndFocus(),
      getAutocorrectStats: () =>
        autocorrectService?.getStats() ?? {
          enabled: db?.getSettings().autocorrectEnabled ?? false,
          fixedCount: 0,
        },
      onSettingsUpdated: syncAfterSettingsChange,
    });

    app.on("activate", () => {
      mainWindow?.showAndFocus();
    });
  });

  app.on("before-quit", () => {
    mainWindow?.markQuitting();
    pillWindow?.markQuitting();
    samjhaoWindow?.markQuitting();
    meetingOverlayWindow?.markQuitting();
  });

  app.on("will-quit", () => {
    globalShortcut.unregisterAll();
    samjhaoOutsideClickUnsub?.();
    samjhaoOutsideClickUnsub = null;
    meetingController?.dispose();
    samjhaoController?.dispose();
    pillController?.dispose();
    inserter?.dispose();
    autocorrectService?.stop();
    meetingMarkHotkeyService?.stop();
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
