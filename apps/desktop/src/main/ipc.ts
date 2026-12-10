import electron, { type BrowserWindow } from "electron";
import {
  APP_NAME,
  APP_VERSION,
  type ApiKeyProvider,
  type AppSettings,
  type DictionaryEntry,
  type NewDictionaryEntry,
} from "@flow/core";
import {
  IPC_CHANNELS,
  type ApiKeySourceMap,
  type DesktopAppInfo,
  type DictateAudioPayload,
  type DictateIpcResult,
  type HotkeyStatus,
  type MicPermissionStatus,
  type RecordingCommand,
} from "../shared/ipc.js";
import type { FlowDatabase } from "./db.js";
import type { HotkeyService } from "./hotkey-service.js";
import type { EncryptedSecretStore } from "./secret-store.js";
import { runDesktopDictation } from "./transcriber.js";

const { ipcMain, systemPreferences } = electron;

interface IpcDependencies {
  db: FlowDatabase;
  secrets: EncryptedSecretStore;
  hotkeyService: HotkeyService;
  getMainWindow: () => BrowserWindow;
  onSettingsUpdated: (settings: AppSettings) => void;
}

/**
 * Registers IPC handlers that safely connect the React UI to SQLite, OS Keychain, Hotkeys, and AI pipeline.
 */
export function registerIpcHandlers(deps: IpcDependencies): void {
  ipcMain.handle(
    IPC_CHANNELS.APP_GET_INFO,
    (): DesktopAppInfo => ({
      name: APP_NAME,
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
      const updated = deps.db.updateSettings(patch ?? {});
      deps.onSettingsUpdated(updated);
      broadcastSettings(deps.getMainWindow(), updated);
      return updated;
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
    IPC_CHANNELS.DICTATE_RUN,
    async (_event, payload: DictateAudioPayload): Promise<DictateIpcResult> => {
      return runDesktopDictation(deps.db, deps.secrets, payload);
    }
  );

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
    }
  );

  ipcMain.handle(IPC_CHANNELS.MIC_GET_PERMISSION, (): MicPermissionStatus => {
    if (process.platform === "darwin" || process.platform === "win32") {
      const status = systemPreferences.getMediaAccessStatus("microphone");
      if (status === "granted" || status === "denied" || status === "not-determined") {
        return status;
      }
    }
    return "unknown";
  });

  ipcMain.handle(IPC_CHANNELS.MIC_REQUEST_PERMISSION, async (): Promise<boolean> => {
    if (process.platform === "darwin") {
      return systemPreferences.askForMediaAccess("microphone");
    }
    return true;
  });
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
