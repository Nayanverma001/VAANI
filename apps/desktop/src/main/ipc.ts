import electron, { type BrowserWindow } from "electron";

const { ipcMain } = electron;
import {
  APP_NAME,
  APP_VERSION,
  type ApiKeyProvider,
  type AppSettings,
} from "@flow/core";
import { IPC_CHANNELS, type DesktopAppInfo } from "../shared/ipc.js";
import type { FlowDatabase } from "./db.js";
import type { EncryptedSecretStore } from "./secret-store.js";

interface IpcDependencies {
  db: FlowDatabase;
  secrets: EncryptedSecretStore;
  getMainWindow: () => BrowserWindow;
  onSettingsUpdated: (settings: AppSettings) => void;
}

/**
 * Registers IPC handlers that safely connect the React UI to SQLite and OS Keychain.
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

  ipcMain.handle(
    IPC_CHANNELS.KEYS_SET,
    (_event, provider: ApiKeyProvider, apiKey: string) => {
      deps.secrets.setKey(provider, apiKey);
      return deps.secrets.getKeyStatus();
    }
  );

  ipcMain.handle(IPC_CHANNELS.KEYS_DELETE, (_event, provider: ApiKeyProvider) => {
    deps.secrets.deleteKey(provider);
    return deps.secrets.getKeyStatus();
  });
}

export function broadcastSettings(win: BrowserWindow, settings: AppSettings): void {
  if (!win.isDestroyed()) {
    win.webContents.send(IPC_CHANNELS.SETTINGS_CHANGED, settings);
  }
}
