import type {
  ApiKeyProvider,
  ApiKeyStatus,
  AppSettings,
  DictationPipelineOutput,
  DictionaryEntry,
  HotkeyMode,
  NewDictionaryEntry,
  ProviderFailureCode,
  SpeechMode,
} from "@flow/core";

/**
 * Shared IPC channel names so Main, Preload, and Renderer always stay in sync.
 */
export const IPC_CHANNELS = {
  APP_GET_INFO: "flow:app:get-info",
  SETTINGS_GET: "flow:settings:get",
  SETTINGS_UPDATE: "flow:settings:update",
  SETTINGS_RESET: "flow:settings:reset",
  SETTINGS_CHANGED: "flow:settings:changed",
  KEYS_GET_STATUS: "flow:keys:get-status",
  KEYS_GET_SOURCES: "flow:keys:get-sources",
  KEYS_SET: "flow:keys:set",
  KEYS_DELETE: "flow:keys:delete",
  DICT_LIST: "flow:dict:list",
  DICT_ADD: "flow:dict:add",
  DICT_DELETE: "flow:dict:delete",
  HOTKEY_GET_STATUS: "flow:hotkey:get-status",
  HOTKEY_STATUS_CHANGED: "flow:hotkey:status-changed",
  RECORDING_COMMAND: "flow:recording:command",
  RECORDING_TOGGLE_MANUAL: "flow:recording:toggle-manual",
  RECORDING_SYNC_STATE: "flow:recording:sync-state",
  MIC_GET_PERMISSION: "flow:mic:get-permission",
  MIC_REQUEST_PERMISSION: "flow:mic:request-permission",
  DICTATE_RUN: "flow:dictate:run",
} as const;

export interface DesktopAppInfo {
  name: string;
  version: string;
  platform: NodeJS.Platform;
}

export interface HotkeyStatus {
  active: boolean;
  hotkey: string;
  mode: HotkeyMode;
  accessibilityRequired: boolean;
  capsLockWarning: boolean;
  error?: string;
}

export interface RecordingCommand {
  action: "start" | "stop";
  source: "hotkey" | "manual";
}

export type MicPermissionStatus = "granted" | "denied" | "not-determined" | "unknown";

export type KeySource = "keychain" | "env" | "missing";
export type ApiKeySourceMap = Record<ApiKeyProvider, KeySource>;

export interface DictateAudioPayload {
  wavBytes: Uint8Array;
  durationMs: number;
  speechModeOverride?: SpeechMode;
}

export type DictateIpcResult =
  | {
      ok: true;
      output: DictationPipelineOutput;
    }
  | {
      ok: false;
      errorMessage: string;
      retryable: boolean;
      code?: ProviderFailureCode;
    };

export interface HotkeyOption {
  value: string;
  label: string;
}

export const SUPPORTED_HOTKEY_OPTIONS: readonly HotkeyOption[] = [
  { value: "RightAlt", label: "Right Alt (recommended)" },
  { value: "F9", label: "F9" },
  { value: "F8", label: "F8" },
  { value: "F10", label: "F10" },
  { value: "RightCtrl", label: "Right Ctrl" },
  { value: "LeftAlt", label: "Left Alt" },
  { value: "CapsLock", label: "Caps Lock (no OS suppression yet)" },
];

/**
 * Safe API exposed from Preload to the React UI via window.flowApi.
 */
export interface FlowDesktopApi {
  getAppInfo(): Promise<DesktopAppInfo>;
  getSettings(): Promise<AppSettings>;
  updateSettings(patch: Partial<AppSettings>): Promise<AppSettings>;
  resetSettings(): Promise<AppSettings>;
  getKeyStatus(): Promise<ApiKeyStatus>;
  getKeySources(): Promise<ApiKeySourceMap>;
  setApiKey(provider: ApiKeyProvider, apiKey: string): Promise<ApiKeySourceMap>;
  deleteApiKey(provider: ApiKeyProvider): Promise<ApiKeySourceMap>;
  listDictionary(): Promise<DictionaryEntry[]>;
  addDictionaryEntry(entry: NewDictionaryEntry): Promise<DictionaryEntry>;
  deleteDictionaryEntry(id: string): Promise<void>;
  getHotkeyStatus(): Promise<HotkeyStatus>;
  toggleManualRecording(): Promise<void>;
  syncRecordingState(isRecording: boolean): Promise<void>;
  getMicPermission(): Promise<MicPermissionStatus>;
  requestMicPermission(): Promise<boolean>;
  dictateAudio(payload: DictateAudioPayload): Promise<DictateIpcResult>;
  onSettingsChanged(listener: (settings: AppSettings) => void): () => void;
  onHotkeyStatusChanged(listener: (status: HotkeyStatus) => void): () => void;
  onRecordingCommand(listener: (command: RecordingCommand) => void): () => void;
}
