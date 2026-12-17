import { contextBridge, ipcRenderer } from "electron";
import type {
  ApiKeyProvider,
  AppSettings,
  ExplainLevel,
  NewAppStyleRule,
  NewCustomStyle,
  NewDictionaryEntry,
} from "@flow/core";
import {
  IPC_CHANNELS,
  type DictateAudioPayload,
  type FlowDesktopApi,
  type HotkeyStatus,
  type PillStatus,
  type PillViewState,
  type PrivacySettingsTarget,
  type RecordingCommand,
  type SamjhaoStreamChunkEvent,
  type SamjhaoViewState,
  type UndoInsertionResult,
} from "../shared/ipc.js";

/**
 * Exposes a narrow, typed API to the React windows without giving the UI direct Node access.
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
  importEnvKeysFile: () => ipcRenderer.invoke(IPC_CHANNELS.KEYS_IMPORT_FILE),
  listDictionary: () => ipcRenderer.invoke(IPC_CHANNELS.DICT_LIST),
  addDictionaryEntry: (entry: NewDictionaryEntry) =>
    ipcRenderer.invoke(IPC_CHANNELS.DICT_ADD, entry),
  deleteDictionaryEntry: (id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.DICT_DELETE, id),
  listHistory: (limit?: number) =>
    ipcRenderer.invoke(IPC_CHANNELS.HISTORY_LIST, limit),
  updateHistoryEntry: (id: string, finalText: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.HISTORY_UPDATE, id, finalText),
  deleteHistoryEntry: (id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.HISTORY_DELETE, id),
  clearHistory: () => ipcRenderer.invoke(IPC_CHANNELS.HISTORY_CLEAR),
  listCustomStyles: () => ipcRenderer.invoke(IPC_CHANNELS.STYLES_LIST),
  addCustomStyle: (style: NewCustomStyle) =>
    ipcRenderer.invoke(IPC_CHANNELS.STYLES_ADD, style),
  deleteCustomStyle: (id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.STYLES_DELETE, id),
  listAppRules: () => ipcRenderer.invoke(IPC_CHANNELS.APP_RULES_LIST),
  addAppRule: (rule: NewAppStyleRule) =>
    ipcRenderer.invoke(IPC_CHANNELS.APP_RULES_ADD, rule),
  setAppRuleEnabled: (id: string, enabled: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.APP_RULES_TOGGLE, id, enabled),
  deleteAppRule: (id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.APP_RULES_DELETE, id),
  getLastActiveWindow: () => ipcRenderer.invoke(IPC_CHANNELS.ACTIVE_WINDOW_GET),
  getHotkeyStatus: () => ipcRenderer.invoke(IPC_CHANNELS.HOTKEY_GET_STATUS),
  toggleManualRecording: () => ipcRenderer.invoke(IPC_CHANNELS.RECORDING_TOGGLE_MANUAL),
  syncRecordingState: (isRecording: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.RECORDING_SYNC_STATE, isRecording),
  getMicPermission: () => ipcRenderer.invoke(IPC_CHANNELS.MIC_GET_PERMISSION),
  requestMicPermission: () => ipcRenderer.invoke(IPC_CHANNELS.MIC_REQUEST_PERMISSION),
  getOsReadiness: () => ipcRenderer.invoke(IPC_CHANNELS.OS_READINESS_GET),
  openOsPrivacySettings: (target: PrivacySettingsTarget) =>
    ipcRenderer.invoke(IPC_CHANNELS.OS_OPEN_PRIVACY_SETTINGS, target),
  dictateAudio: (payload: DictateAudioPayload) =>
    ipcRenderer.invoke(IPC_CHANNELS.DICTATE_RUN, payload),
  undoLastDictation: () => ipcRenderer.invoke(IPC_CHANNELS.DICTATE_UNDO),
  getPillState: () => ipcRenderer.invoke(IPC_CHANNELS.PILL_GET_STATE),
  reportPillState: (status: PillStatus, message?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.PILL_SET_STATE, status, message),
  setPillInteractive: (interactive: boolean) => {
    ipcRenderer.send(IPC_CHANNELS.PILL_SET_INTERACTIVE, interactive);
  },
  sendAudioLevel: (level: number) => {
    ipcRenderer.send(IPC_CHANNELS.PILL_AUDIO_LEVEL, level);
  },
  cyclePillLanguage: () => ipcRenderer.invoke(IPC_CHANNELS.PILL_CYCLE_LANGUAGE),
  cyclePillStyle: () => ipcRenderer.invoke(IPC_CHANNELS.PILL_CYCLE_STYLE),
  openMainWindow: () => ipcRenderer.invoke(IPC_CHANNELS.PILL_OPEN_MAIN),
  getSamjhaoState: () => ipcRenderer.invoke(IPC_CHANNELS.SAMJHAO_GET_STATE),
  closeSamjhaoCard: () => ipcRenderer.invoke(IPC_CHANNELS.SAMJHAO_CLOSE),
  setSamjhaoLevel: (level: ExplainLevel) =>
    ipcRenderer.invoke(IPC_CHANNELS.SAMJHAO_SET_LEVEL, level),
  retrySamjhao: () => ipcRenderer.invoke(IPC_CHANNELS.SAMJHAO_RETRY),
  explainSamjhaoText: (text: string, level?: ExplainLevel) =>
    ipcRenderer.invoke(IPC_CHANNELS.SAMJHAO_TEST_EXPLAIN, text, level),
  followUpSamjhaoText: (question: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.SAMJHAO_FOLLOW_UP_TEXT, question),
  followUpSamjhaoVoice: (wavBytes: Uint8Array, durationMs: number) =>
    ipcRenderer.invoke(IPC_CHANNELS.SAMJHAO_FOLLOW_UP_VOICE, wavBytes, durationMs),
  setSamjhaoInteractionPause: (paused: boolean) => {
    ipcRenderer.send(IPC_CHANNELS.SAMJHAO_SET_INTERACTION_PAUSE, paused);
  },
  setSamjhaoCardHeight: (heightPx: number) => {
    ipcRenderer.send(IPC_CHANNELS.SAMJHAO_SET_CARD_HEIGHT, heightPx);
  },
  dragSamjhaoCardBy: (dx: number, dy: number) => {
    ipcRenderer.send(IPC_CHANNELS.SAMJHAO_DRAG_BY, dx, dy);
  },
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
  onPillStateChanged: (listener) => {
    const wrapped = (_event: Electron.IpcRendererEvent, state: PillViewState) => {
      listener(state);
    };
    ipcRenderer.on(IPC_CHANNELS.PILL_STATE_CHANGED, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.PILL_STATE_CHANGED, wrapped);
    };
  },
  onSamjhaoStateChanged: (listener) => {
    const wrapped = (_event: Electron.IpcRendererEvent, state: SamjhaoViewState) => {
      listener(state);
    };
    ipcRenderer.on(IPC_CHANNELS.SAMJHAO_STATE_CHANGED, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.SAMJHAO_STATE_CHANGED, wrapped);
    };
  },
  onSamjhaoChunk: (listener) => {
    const wrapped = (
      _event: Electron.IpcRendererEvent,
      chunk: SamjhaoStreamChunkEvent
    ) => {
      listener(chunk);
    };
    ipcRenderer.on(IPC_CHANNELS.SAMJHAO_CHUNK, wrapped);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.SAMJHAO_CHUNK, wrapped);
    };
  },
};

contextBridge.exposeInMainWorld("flowApi", flowApi);
