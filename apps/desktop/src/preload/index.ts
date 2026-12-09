import { contextBridge, ipcRenderer } from "electron";
import type { ApiKeyProvider, AppSettings } from "@flow/core";
import { IPC_CHANNELS, type FlowDesktopApi } from "../shared/ipc.js";

/**
 * Exposes a narrow, typed API to the React screen without giving the UI direct Node access.
 */
const flowApi: FlowDesktopApi = {
  getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_INFO),
  getSettings: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET),
  updateSettings: (patch: Partial<AppSettings>) =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_UPDATE, patch),
  resetSettings: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_RESET),
  getKeyStatus: () => ipcRenderer.invoke(IPC_CHANNELS.KEYS_GET_STATUS),
  setApiKey: (provider: ApiKeyProvider, apiKey: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.KEYS_SET, provider, apiKey),
  deleteApiKey: (provider: ApiKeyProvider) =>
    ipcRenderer.invoke(IPC_CHANNELS.KEYS_DELETE, provider),
  onSettingsChanged: (listener) => {
    const wrapped = (_event: Electron.IpcRendererEvent, settings: AppSettings) => {
      listener(settings);
    };
    ipcRenderer.on(IPC_CHANNELS.SETTINGS_CHANGED, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.SETTINGS_CHANGED, wrapped);
    };
  },
};

contextBridge.exposeInMainWorld("flowApi", flowApi);
