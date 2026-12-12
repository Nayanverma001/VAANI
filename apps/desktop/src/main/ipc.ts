import { readFile } from "node:fs/promises";
import electron, { type BrowserWindow } from "electron";
import {
  BRAND_NAME,
  APP_VERSION,
  type ActiveWindowInfo,
  type ApiKeyProvider,
  type AppSettings,
  type AppStyleRule,
  type CustomStyle,
  type DictationHistoryEntry,
  type DictionaryEntry,
  type NewAppStyleRule,
  type NewCustomStyle,
  type NewDictionaryEntry,
} from "@flow/core";
import {
  IPC_CHANNELS,
  type ApiKeySourceMap,
  type DesktopAppInfo,
  type DictateAudioPayload,
  type DictateIpcResult,
  type HotkeyStatus,
  type ImportEnvKeysResult,
  type MicPermissionStatus,
  type OsReadinessStatus,
  type PillStatus,
  type PillViewState,
  type PrivacySettingsTarget,
  type RecordingCommand,
  type UndoInsertionResult,
} from "../shared/ipc.js";
import type { ActiveWindowService } from "./active-window.js";
import { parseEnvApiKeys } from "./env.js";
import type { FlowDatabase } from "./db.js";
import type { HotkeyService } from "./hotkey-service.js";
import type { TextInserterService } from "./inserter-service.js";
import {
  getNextQuickLanguage,
  getNextWritingStyle,
  type PillStateController,
} from "./pill-controller.js";
import {
  computeOsReadinessStatus,
  resolvePrivacySettingsUrl,
} from "./readiness.js";
import type { EncryptedSecretStore } from "./secret-store.js";
import { runDesktopDictation } from "./transcriber.js";

const { app, dialog, ipcMain, shell, systemPreferences } = electron;

interface IpcDependencies {
  db: FlowDatabase;
  secrets: EncryptedSecretStore;
  hotkeyService: HotkeyService;
  inserter: TextInserterService;
  pillController: PillStateController;
  activeWindow: ActiveWindowService;
  getCapturedRecordingWindow: () => Promise<ActiveWindowInfo | undefined>;
  getMainWindow: () => BrowserWindow;
  showMainWindow: () => void;
  onSettingsUpdated: (settings: AppSettings) => void;
}

/**
 * Registers IPC handlers connecting the Main UI and Floating Pill to SQLite, Keychain, Hotkeys, and AI pipeline.
 */
export function registerIpcHandlers(deps: IpcDependencies): void {
  const applySettingsUpdate = (patch: Partial<AppSettings>): AppSettings => {
    const updated = deps.db.updateSettings(patch);
    deps.onSettingsUpdated(updated);
    broadcastSettings(deps.getMainWindow(), updated);
    return updated;
  };

  ipcMain.handle(
    IPC_CHANNELS.APP_GET_INFO,
    (): DesktopAppInfo => ({
      name: BRAND_NAME,
      version: APP_VERSION,
      platform: process.platform,
    })
  );

  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET, (): AppSettings => {
    return deps.db.getSettings();
  });

  ipcMain.handle(
    IPC_CHANNELS.SETTINGS_UPDATE,
    (_event, patch: Partial<AppSettings>): AppSettings => {
      return applySettingsUpdate(patch ?? {});
    }
  );

  ipcMain.handle(IPC_CHANNELS.SETTINGS_RESET, (): AppSettings => {
    const reset = deps.db.resetSettings();
    deps.onSettingsUpdated(reset);
    broadcastSettings(deps.getMainWindow(), reset);
    return reset;
  });

  ipcMain.handle(IPC_CHANNELS.KEYS_GET_STATUS, () => {
    return deps.secrets.getKeyStatus();
  });

  ipcMain.handle(IPC_CHANNELS.KEYS_GET_SOURCES, (): ApiKeySourceMap => {
    return deps.secrets.getKeySources();
  });

  ipcMain.handle(
    IPC_CHANNELS.KEYS_SET,
    (_event, provider: ApiKeyProvider, apiKey: string): ApiKeySourceMap => {
      deps.secrets.setKey(provider, apiKey);
      return deps.secrets.getKeySources();
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.KEYS_DELETE,
    (_event, provider: ApiKeyProvider): ApiKeySourceMap => {
      deps.secrets.deleteKey(provider);
      return deps.secrets.getKeySources();
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.KEYS_IMPORT_FILE,
    async (): Promise<ImportEnvKeysResult> => {
      try {
        const picker = await dialog.showOpenDialog(deps.getMainWindow(), {
          title: "Import Vaani API Keys (.env)",
          buttonLabel: "Import Keys",
          properties: ["openFile", "showHiddenFiles"],
          filters: [
            { name: "Environment files", extensions: ["env", "txt"] },
            { name: "All files", extensions: ["*"] },
          ],
        });

        if (picker.canceled || picker.filePaths.length === 0) {
          return { canceled: true, importedProviders: [] };
        }

        const filePath = picker.filePaths[0];
        if (!filePath) {
          return { canceled: true, importedProviders: [] };
        }

        const raw = await readFile(filePath, "utf8");
        const parsed = parseEnvApiKeys(raw);
        const entries = Object.entries(parsed) as Array<[ApiKeyProvider, string]>;
        if (entries.length === 0) {
          return {
            canceled: false,
            importedProviders: [],
            error:
              "No supported keys found in that file (expected SARVAM_API_KEY, GROQ_API_KEY, or GEMINI_API_KEY).",
          };
        }

        const importedProviders: ApiKeyProvider[] = [];
        for (const [provider, value] of entries) {
          deps.secrets.setKey(provider, value);
          importedProviders.push(provider);
        }

        return {
          canceled: false,
          importedProviders,
          sources: deps.secrets.getKeySources(),
        };
      } catch (error) {
        return {
          canceled: false,
          importedProviders: [],
          error:
            error instanceof Error
              ? error.message
              : "Could not import keys into OS keychain.",
        };
      }
    }
  );

  ipcMain.handle(IPC_CHANNELS.DICT_LIST, (): DictionaryEntry[] => {
    return deps.db.listDictionary();
  });

  ipcMain.handle(
    IPC_CHANNELS.DICT_ADD,
    (_event, entry: NewDictionaryEntry): DictionaryEntry => {
      return deps.db.addDictionaryEntry(entry);
    }
  );

  ipcMain.handle(IPC_CHANNELS.DICT_DELETE, (_event, id: string): void => {
    deps.db.deleteDictionaryEntry(id);
  });

  ipcMain.handle(
    IPC_CHANNELS.HISTORY_LIST,
    (_event, limit?: number): DictationHistoryEntry[] => {
      return deps.db.listHistory(limit);
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.HISTORY_UPDATE,
    (_event, id: string, finalText: string): DictationHistoryEntry | undefined => {
      const updated = deps.db.updateHistoryEntry(id, { finalText });
      broadcastHistoryChanged(deps.getMainWindow());
      return updated;
    }
  );

  ipcMain.handle(IPC_CHANNELS.HISTORY_DELETE, (_event, id: string): void => {
    deps.db.deleteHistoryEntry(id);
    broadcastHistoryChanged(deps.getMainWindow());
  });

  ipcMain.handle(IPC_CHANNELS.HISTORY_CLEAR, (): void => {
    deps.db.clearHistory();
    broadcastHistoryChanged(deps.getMainWindow());
  });

  ipcMain.handle(IPC_CHANNELS.STYLES_LIST, (): CustomStyle[] => {
    return deps.db.listCustomStyles();
  });

  ipcMain.handle(
    IPC_CHANNELS.STYLES_ADD,
    (_event, style: NewCustomStyle): CustomStyle => {
      return deps.db.addCustomStyle(style);
    }
  );

  ipcMain.handle(IPC_CHANNELS.STYLES_DELETE, (_event, id: string): void => {
    deps.db.deleteCustomStyle(id);
    const latestSettings = deps.db.getSettings();
    deps.onSettingsUpdated(latestSettings);
    broadcastSettings(deps.getMainWindow(), latestSettings);
  });

  ipcMain.handle(IPC_CHANNELS.APP_RULES_LIST, (): AppStyleRule[] => {
    return deps.db.listAppRules();
  });

  ipcMain.handle(
    IPC_CHANNELS.APP_RULES_ADD,
    (_event, rule: NewAppStyleRule): AppStyleRule => {
      return deps.db.addAppRule(rule);
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.APP_RULES_TOGGLE,
    (_event, id: string, enabled: boolean): void => {
      deps.db.setAppRuleEnabled(id, Boolean(enabled));
    }
  );

  ipcMain.handle(IPC_CHANNELS.APP_RULES_DELETE, (_event, id: string): void => {
    deps.db.deleteAppRule(id);
  });

  ipcMain.handle(
    IPC_CHANNELS.ACTIVE_WINDOW_GET,
    async (): Promise<ActiveWindowInfo | undefined> => {
      return (await deps.activeWindow.capture({ preferExternal: true })) ??
        deps.activeWindow.getLastExternalWindow();
    }
  );

  ipcMain.handle(
    IPC_CHANNELS.DICTATE_RUN,
    async (_event, payload: DictateAudioPayload): Promise<DictateIpcResult> => {
      deps.pillController.showProcessing();
      const targetWindow = payload.autoInsert
        ? await deps.getCapturedRecordingWindow()
        : undefined;

      const result = await runDesktopDictation(
        deps.db,
        deps.secrets,
        deps.inserter,
        payload,
        targetWindow
      );

      if (result.ok) {
        if (result.historyEntry) {
          broadcastHistoryChanged(deps.getMainWindow());
        }

        if (!result.output.finalText) {
          deps.pillController.setStatus("idle");
        } else if (result.insertion.attempted && !result.insertion.ok) {
          deps.pillController.showError(
            result.insertion.error ?? "Could not paste — copied instead"
          );
        } else {
          deps.pillController.showDone(
            result.insertion.attempted && result.insertion.ok ? "Typed" : "Ready"
          );
        }
      } else {
        deps.pillController.showError(result.errorMessage);
      }

      return result;
    }
  );

  ipcMain.handle(IPC_CHANNELS.DICTATE_UNDO, async (): Promise<UndoInsertionResult> => {
    return deps.inserter.undoLastInsertion();
  });

  ipcMain.handle(IPC_CHANNELS.HOTKEY_GET_STATUS, (): HotkeyStatus => {
    return deps.hotkeyService.getStatus();
  });

  ipcMain.handle(IPC_CHANNELS.RECORDING_TOGGLE_MANUAL, (): void => {
    deps.hotkeyService.toggleManualRecording();
  });

  ipcMain.handle(
    IPC_CHANNELS.RECORDING_SYNC_STATE,
    (_event, isRecording: boolean): void => {
      const settings = deps.db.getSettings();
      deps.hotkeyService.syncExternalRecordingState(
        Boolean(isRecording),
        settings.hotkeyMode
      );
      if (!isRecording && deps.pillController.getState().status === "listening") {
        deps.pillController.setStatus("idle");
      }
    }
  );

  ipcMain.handle(IPC_CHANNELS.MIC_GET_PERMISSION, (): MicPermissionStatus => {
    return readMicPermissionStatus();
  });

  ipcMain.handle(IPC_CHANNELS.MIC_REQUEST_PERMISSION, async (): Promise<boolean> => {
    if (process.platform === "darwin") {
      return systemPreferences.askForMediaAccess("microphone");
    }
    return true;
  });

  ipcMain.handle(IPC_CHANNELS.OS_READINESS_GET, (): OsReadinessStatus => {
    const hotkeyStatus = deps.hotkeyService.getStatus();
    const keyStatus = deps.secrets.getKeyStatus();
    const settings = deps.db.getSettings();
    const accessibilityGranted =
      process.platform === "darwin"
        ? systemPreferences.isTrustedAccessibilityClient(false)
        : true;
    const osLoginItemOpenAtLogin = app.isPackaged
      ? app.getLoginItemSettings().openAtLogin
      : settings.launchAtLogin;

    return computeOsReadinessStatus({
      platform: process.platform,
      isPackaged: app.isPackaged,
      micPermission: readMicPermissionStatus(),
      accessibilityGranted,
      hotkeyReady: hotkeyStatus.active,
      hotkeyError: hotkeyStatus.error,
      launchAtLoginSetting: settings.launchAtLogin,
      osLoginItemOpenAtLogin,
      hasSpeechKey: Boolean(keyStatus.sarvam || keyStatus.groq),
      hasTransformKey: Boolean(keyStatus.gemini || keyStatus.groq),
    });
  });

  ipcMain.handle(
    IPC_CHANNELS.OS_OPEN_PRIVACY_SETTINGS,
    async (_event, target: PrivacySettingsTarget): Promise<boolean> => {
      if (process.platform === "darwin" && target === "accessibility") {
        // Trigger macOS Accessibility prompt if not yet trusted
        systemPreferences.isTrustedAccessibilityClient(true);
      }
      const url = resolvePrivacySettingsUrl(target, process.platform);
      if (!url) return false;
      await shell.openExternal(url);
      return true;
    }
  );

  ipcMain.handle(IPC_CHANNELS.PILL_GET_STATE, (): PillViewState => {
    return deps.pillController.getState();
  });

  ipcMain.handle(
    IPC_CHANNELS.PILL_SET_STATE,
    (_event, status: PillStatus, message?: string): void => {
      deps.pillController.setStatus(status, message);
    }
  );

  ipcMain.on(IPC_CHANNELS.PILL_AUDIO_LEVEL, (_event, level: number) => {
    deps.pillController.updateAudioLevel(level);
  });

  ipcMain.on(IPC_CHANNELS.PILL_SET_INTERACTIVE, (_event, interactive: boolean) => {
    deps.pillController.setInteractive(Boolean(interactive));
  });

  ipcMain.handle(IPC_CHANNELS.PILL_CYCLE_LANGUAGE, (): AppSettings => {
    const current = deps.db.getSettings();
    const nextPatch = getNextQuickLanguage(current);
    return applySettingsUpdate(nextPatch);
  });

  ipcMain.handle(IPC_CHANNELS.PILL_CYCLE_STYLE, (): AppSettings => {
    const current = deps.db.getSettings();
    const nextStyle = getNextWritingStyle(current.writingStyle);
    return applySettingsUpdate({ writingStyle: nextStyle });
  });

  ipcMain.handle(IPC_CHANNELS.PILL_OPEN_MAIN, (): void => {
    deps.showMainWindow();
  });
}

function readMicPermissionStatus(): MicPermissionStatus {
  if (process.platform === "darwin" || process.platform === "win32") {
    const status = systemPreferences.getMediaAccessStatus("microphone");
    if (status === "granted" || status === "denied" || status === "not-determined") {
      return status;
    }
  }
  return "unknown";
}

export function broadcastSettings(win: BrowserWindow, settings: AppSettings): void {
  if (!win.isDestroyed()) {
    win.webContents.send(IPC_CHANNELS.SETTINGS_CHANGED, settings);
  }
}

export function broadcastHotkeyStatus(win: BrowserWindow, status: HotkeyStatus): void {
  if (!win.isDestroyed()) {
    win.webContents.send(IPC_CHANNELS.HOTKEY_STATUS_CHANGED, status);
  }
}

export function sendRecordingCommand(win: BrowserWindow, command: RecordingCommand): void {
  if (!win.isDestroyed()) {
    win.webContents.send(IPC_CHANNELS.RECORDING_COMMAND, command);
  }
}

export function broadcastHistoryChanged(win: BrowserWindow): void {
  if (!win.isDestroyed()) {
    win.webContents.send(IPC_CHANNELS.HISTORY_CHANGED);
  }
}

export function broadcastUndoNotice(
  win: BrowserWindow,
  result: UndoInsertionResult
): void {
  if (!win.isDestroyed()) {
    win.webContents.send(IPC_CHANNELS.DICTATE_UNDO_NOTICE, result);
  }
}
