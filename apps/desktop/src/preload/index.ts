import { contextBridge, ipcRenderer } from "electron";
import type { ApiKeyProvider, AppSettings, NewDictionaryEntry } from "@flow/core";
import {
  IPC_CHANNELS,
  type DictateAudioPayload,
  type FlowDesktopApi,
  type HotkeyStatus,
  type RecordingCommand,
  type UndoInsertionResult,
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
  listDictionary: () => ipcRenderer.invoke(IPC_CHANNELS.DICT_LIST),
  addDictionaryEntry: (entry: NewDictionaryEntry) =>
    ipcRenderer.invoke(IPC_CHANNELS.DICT_ADD, entry),
  deleteDictionaryEntry: (id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.DICT_DELETE, id),
  listHistory: (limit?: number) =>
    ipcRenderer.invoke(IPC_CHANNELS.HISTORY_LIST, limit),
  deleteHistoryEntry: (id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.HISTORY_DELETE, id),
  clearHistory: () => ipcRenderer.invoke(IPC_CHANNELS.HISTORY_CLEAR),
  getHotkeyStatus: () => ipcRenderer.invoke(IPC_CHANNELS.HOTKEY_GET_STATUS),
  toggleManualRecording: () => ipcRenderer.invoke(IPC_CHANNELS.RECORDING_TOGGLE_MANUAL),
  syncRecordingState: (isRecording: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.RECORDING_SYNC_STATE, isRecording),
  getMicPermission: () => ipcRenderer.invoke(IPC_CHANNELS.MIC_GET_PERMISSION),
  requestMicPermission: () => ipcRenderer.invoke(IPC_CHANNELS.MIC_REQUEST_PERMISSION),
  dictateAudio: (payload: DictateAudioPayload) =>
    ipcRenderer.invoke(IPC_CHANNELS.DICTATE_RUN, payload),
  undoLastDictation: () => ipcRenderer.invoke(IPC_CHANNELS.DICTATE_UNDO),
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
  onHistoryChanged: (listener) => {
    const wrapped = () => {
      listener();
    };
    ipcRenderer.on(IPC_CHANNELS.HISTORY_CHANGED, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.HISTORY_CHANGED, wrapped);
    };
  },
  onUndoNotice: (listener) => {
    const wrapped = (_event: Electron.IpcRendererEvent, result: UndoInsertionResult) => {
      listener(result);
    };
    ipcRenderer.on(IPC_CHANNELS.DICTATE_UNDO_NOTICE, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.DICTATE_UNDO_NOTICE, wrapped);
    };
  },
};

contextBridge.exposeInMainWorld("flowApi", flowApi);
