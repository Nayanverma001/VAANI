import { contextBridge, ipcRenderer } from "electron";
import type { ApiKeyProvider, AppSettings } from "@flow/core";
import {
  IPC_CHANNELS,
  type FlowDesktopApi,
  type HotkeyStatus,
  type RecordingCommand,
  type TranscribeAudioPayload,
} from "../shared/ipc.js";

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
  getKeySources: () => ipcRenderer.invoke(IPC_CHANNELS.KEYS_GET_SOURCES),
  setApiKey: (provider: ApiKeyProvider, apiKey: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.KEYS_SET, provider, apiKey),
  deleteApiKey: (provider: ApiKeyProvider) =>
    ipcRenderer.invoke(IPC_CHANNELS.KEYS_DELETE, provider),
  getHotkeyStatus: () => ipcRenderer.invoke(IPC_CHANNELS.HOTKEY_GET_STATUS),
  toggleManualRecording: () => ipcRenderer.invoke(IPC_CHANNELS.RECORDING_TOGGLE_MANUAL),
  syncRecordingState: (isRecording: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.RECORDING_SYNC_STATE, isRecording),
  getMicPermission: () => ipcRenderer.invoke(IPC_CHANNELS.MIC_GET_PERMISSION),
  requestMicPermission: () => ipcRenderer.invoke(IPC_CHANNELS.MIC_REQUEST_PERMISSION),
  transcribeAudio: (payload: TranscribeAudioPayload) =>
    ipcRenderer.invoke(IPC_CHANNELS.AUDIO_TRANSCRIBE, payload),
  onSettingsChanged: (listener) => {
    const wrapped = (_event: Electron.IpcRendererEvent, settings: AppSettings) => {
      listener(settings);
    };
    ipcRenderer.on(IPC_CHANNELS.SETTINGS_CHANGED, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.SETTINGS_CHANGED, wrapped);
    };
  },
  onHotkeyStatusChanged: (listener) => {
    const wrapped = (_event: Electron.IpcRendererEvent, status: HotkeyStatus) => {
      listener(status);
    };
    ipcRenderer.on(IPC_CHANNELS.HOTKEY_STATUS_CHANGED, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.HOTKEY_STATUS_CHANGED, wrapped);
    };
  },
  onRecordingCommand: (listener) => {
    const wrapped = (_event: Electron.IpcRendererEvent, command: RecordingCommand) => {
      listener(command);
    };
    ipcRenderer.on(IPC_CHANNELS.RECORDING_COMMAND, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.RECORDING_COMMAND, wrapped);
    };
  },
};

contextBridge.exposeInMainWorld("flowApi", flowApi);
