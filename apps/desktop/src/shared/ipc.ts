import type {
  ActiveWindowInfo,
  ApiKeyProvider,
  ApiKeyStatus,
  AppSettings,
  AppStyleRule,
  CustomStyle,
  DictationHistoryEntry,
  DictationPipelineOutput,
  DictionaryEntry,
  ExplainLevel,
  ExplainTurn,
  FontStyle,
  HotkeyMode,
  InsertionMethod,
  MeetingMode,
  MeetingSegment,
  MeetingSpeakerProfile,
  MeetingStatus,
  MeetingSummary,
  MeetingTrackRole,
  NewAppStyleRule,
  NewCustomStyle,
  NewDictionaryEntry,
  OutputScript,
  ProviderFailureCode,
  SavedMeetingRecord,
  SpeechMode,
  ThemeMode,
  WritingStyle,
} from "@flow/core";

/**
 * Shared IPC channel names so Main, Preload, and Renderer always stay in sync.
 */
export const IPC_CHANNELS = {
  APP_GET_INFO: "flow:app:get-info",
  CLIPBOARD_WRITE_TEXT: "flow:clipboard:write-text",
  LOCAL_ENGINE_CHECK: "flow:local-engine:check",
  AUTOCORRECT_GET_STATS: "flow:autocorrect:get-stats",
  AUTOCORRECT_STATS_CHANGED: "flow:autocorrect:stats-changed",
  ASSETS_GET_CUSTOM: "flow:assets:get-custom",
  ASSETS_UPLOAD_BACKGROUND: "flow:assets:upload-background",
  ASSETS_CLEAR_BACKGROUND: "flow:assets:clear-background",
  ASSETS_UPLOAD_FONT: "flow:assets:upload-font",
  ASSETS_CLEAR_FONT: "flow:assets:clear-font",
  SETTINGS_GET: "flow:settings:get",
  SETTINGS_UPDATE: "flow:settings:update",
  SETTINGS_RESET: "flow:settings:reset",
  SETTINGS_CHANGED: "flow:settings:changed",
  KEYS_GET_STATUS: "flow:keys:get-status",
  KEYS_GET_SOURCES: "flow:keys:get-sources",
  KEYS_SET: "flow:keys:set",
  KEYS_DELETE: "flow:keys:delete",
  KEYS_IMPORT_FILE: "flow:keys:import-file",
  DICT_LIST: "flow:dict:list",
  DICT_ADD: "flow:dict:add",
  DICT_DELETE: "flow:dict:delete",
  HISTORY_LIST: "flow:history:list",
  HISTORY_UPDATE: "flow:history:update",
  HISTORY_DELETE: "flow:history:delete",
  HISTORY_CLEAR: "flow:history:clear",
  HISTORY_CHANGED: "flow:history:changed",
  STYLES_LIST: "flow:styles:list",
  STYLES_ADD: "flow:styles:add",
  STYLES_DELETE: "flow:styles:delete",
  APP_RULES_LIST: "flow:app-rules:list",
  APP_RULES_ADD: "flow:app-rules:add",
  APP_RULES_TOGGLE: "flow:app-rules:toggle",
  APP_RULES_DELETE: "flow:app-rules:delete",
  ACTIVE_WINDOW_GET: "flow:active-window:get",
  HOTKEY_GET_STATUS: "flow:hotkey:get-status",
  HOTKEY_STATUS_CHANGED: "flow:hotkey:status-changed",
  RECORDING_COMMAND: "flow:recording:command",
  RECORDING_TOGGLE_MANUAL: "flow:recording:toggle-manual",
  RECORDING_SYNC_STATE: "flow:recording:sync-state",
  MIC_GET_PERMISSION: "flow:mic:get-permission",
  MIC_REQUEST_PERMISSION: "flow:mic:request-permission",
  OS_READINESS_GET: "flow:os:readiness",
  OS_OPEN_PRIVACY_SETTINGS: "flow:os:open-privacy",
  DICTATE_RUN: "flow:dictate:run",
  DICTATE_UNDO: "flow:dictate:undo",
  DICTATE_UNDO_NOTICE: "flow:dictate:undo-notice",
  PILL_GET_STATE: "flow:pill:get-state",
  PILL_STATE_CHANGED: "flow:pill:state-changed",
  PILL_SET_STATE: "flow:pill:set-state",
  PILL_SET_INTERACTIVE: "flow:pill:set-interactive",
  PILL_AUDIO_LEVEL: "flow:pill:audio-level",
  PILL_CYCLE_LANGUAGE: "flow:pill:cycle-language",
  PILL_CYCLE_STYLE: "flow:pill:cycle-style",
  PILL_OPEN_MAIN: "flow:pill:open-main",
  SAMJHAO_GET_STATE: "flow:samjhao:get-state",
  SAMJHAO_STATE_CHANGED: "flow:samjhao:state-changed",
  SAMJHAO_CHUNK: "flow:samjhao:chunk",
  SAMJHAO_CLOSE: "flow:samjhao:close",
  SAMJHAO_SET_LEVEL: "flow:samjhao:set-level",
  SAMJHAO_RETRY: "flow:samjhao:retry",
  SAMJHAO_TEST_EXPLAIN: "flow:samjhao:test-explain",
  SAMJHAO_FOLLOW_UP_TEXT: "flow:samjhao:follow-up-text",
  SAMJHAO_FOLLOW_UP_VOICE: "flow:samjhao:follow-up-voice",
  SAMJHAO_SET_INTERACTION_PAUSE: "flow:samjhao:interaction-pause",
  SAMJHAO_SET_CARD_HEIGHT: "flow:samjhao:set-card-height",
  SAMJHAO_DRAG_BY: "flow:samjhao:drag-by",
  MEETING_GET_STATE: "flow:meeting:get-state",
  MEETING_STATE_CHANGED: "flow:meeting:state-changed",
  MEETING_COMMAND: "flow:meeting:command",
  MEETING_START: "flow:meeting:start",
  MEETING_PAUSE: "flow:meeting:pause",
  MEETING_RESUME: "flow:meeting:resume",
  MEETING_STOP: "flow:meeting:stop",
  MEETING_DISCARD: "flow:meeting:discard",
  MEETING_PUSH_AUDIO: "flow:meeting:push-audio",
  MEETING_TOGGLE_IMPORTANT: "flow:meeting:toggle-important",
  MEETING_RENAME_SPEAKER: "flow:meeting:rename-speaker",
  MEETING_SET_OUTPUT_LANGUAGE: "flow:meeting:set-output-language",
  MEETING_SET_VOICE_CONTROLS: "flow:meeting:set-voice-controls",
  MEETING_SET_CLONING_CONSENT: "flow:meeting:set-cloning-consent",
  MEETING_ENROLL_VOICE: "flow:meeting:enroll-voice",
  MEETING_CLEAR_VOICE: "flow:meeting:clear-voice",
  MEETING_NOTIFY_CATCHING_UP: "flow:meeting:notify-catching-up",
  MEETING_PLAY_AUDIO: "flow:meeting:play-audio",
  MEETING_SAVE_RECORD: "flow:meeting:save-record",
  MEETING_LIST_SAVED: "flow:meeting:list-saved",
  MEETING_DELETE_SAVED: "flow:meeting:delete-saved",
  MEETING_EXPORT_MARKDOWN: "flow:meeting:export-markdown",
  MEETING_EXPORT_PDF: "flow:meeting:export-pdf",
  MEETING_SET_OVERLAY_COLLAPSED: "flow:meeting:set-overlay-collapsed",
  MEETING_DRAG_OVERLAY_BY: "flow:meeting:drag-overlay-by",
  MEETING_SET_OVERLAY_HEIGHT: "flow:meeting:set-overlay-height",
} as const;

export type PillStatus = "idle" | "listening" | "processing" | "done" | "error";

export interface PillViewState {
  status: PillStatus;
  level: number;
  message?: string;
  outputLanguage: string;
  outputScript: OutputScript;
  writingStyle: WritingStyle;
  theme: ThemeMode;
  accentColor: string;
  showFloatingDock: boolean;
  hotkey: string;
  hotkeyMode: HotkeyMode;
}

export type SamjhaoStatus =
  | "idle"
  | "reading"
  | "streaming"
  | "done"
  | "empty"
  | "blocked"
  | "error";

export interface SamjhaoViewState {
  requestId: string;
  status: SamjhaoStatus;
  level: ExplainLevel;
  outputLanguage: string;
  truncated: boolean;
  truncationNotice?: string;
  answer: string;
  turns: readonly ExplainTurn[];
  errorMessage?: string;
  fallbackNotice?: string;
  providerName?: string;
  cached: boolean;
  theme: ThemeMode;
  fontStyle: FontStyle;
  accentColor: string;
  lowPowerVisuals: boolean;
  samjhaoHotkey: string;
  voiceRecording?: boolean;
}

export interface SamjhaoStreamChunkEvent {
  requestId: string;
  delta: string;
  accumulated: string;
  done: boolean;
}

export interface MeetingCommand {
  action: "start" | "pause" | "resume" | "stop";
  mode?: MeetingMode;
  loopbackMode?: "native-pid-excluded" | "renderer-display-media";
}

export interface MeetingViewState {
  sessionId: string;
  title: string;
  status: MeetingStatus;
  mode: MeetingMode;
  outputLanguage: string;
  outputScript: OutputScript;
  startedAtMs?: number;
  endedAtMs?: number;
  speakers: MeetingSpeakerProfile[];
  segments: MeetingSegment[];
  summary?: MeetingSummary;
  avgDelayMs: number;
  errorMessage?: string;
  collapsed: boolean;
  loopbackMode: "native-pid-excluded" | "renderer-display-media";
  voiceMuted: boolean;
  voiceVolume: number;
  cloningConsentAccepted: boolean;
  cloningActiveCount: number;
  cloningProgressPct: number;
  twoWayEnabled: boolean;
  peerLanguage: string;
  voiceStatusNote?: string;
  voiceDeletionStatus?: string;
  catchingUpCount: number;
  savedRecordId?: string;
  theme: ThemeMode;
  fontStyle: FontStyle;
  accentColor: string;
  lowPowerVisuals: boolean;
}

export interface MeetingPlayAudioEvent {
  id: string;
  segmentId: string;
  speakerId: string;
  speakerLabel: string;
  audioBytes: Uint8Array;
  mimeType: string;
  enqueuedAtMs: number;
  usedClonedVoice: boolean;
  target?: "local" | "outgoing";
}

export interface LocalEngineStatus {
  ollamaConnected: boolean;
  ollamaModels: string[];
  ollamaError?: string;
  whisperConnected: boolean;
  whisperError?: string;
}

export interface AutocorrectStats {
  enabled: boolean;
  fixedCount: number;
  pausedForApp?: string;
}

export interface CustomAssetsInfo {
  backgroundUrl?: string;
  backgroundName?: string;
  fontUrl?: string;
  fontName?: string;
}

export interface CustomAssetUploadResult {
  canceled: boolean;
  assets?: CustomAssetsInfo;
  error?: string;
}

export interface VoiceEnrollmentResult {
  ok: boolean;
  voiceId?: string;
  name?: string;
  error?: string;
}

export interface MeetingExportResult {
  canceled: boolean;
  filePath?: string;
  error?: string;
}

export const MEETING_MODE_OPTIONS: ReadonlyArray<{
  id: MeetingMode;
  label: string;
  desc: string;
}> = [
  {
    id: "transcribe",
    label: "Transcribe only",
    desc: "Dual-track captions (Me vs Others) with structured post-meeting notes",
  },
  {
    id: "interpret-captions",
    label: "Interpret (captions)",
    desc: "Live translated captions into your chosen language & script",
  },
  {
    id: "interpret-voice",
    label: "Interpret + voice",
    desc: "Captions plus local interpreted audio playback to your headphones",
  },
];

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
export type PrivacySettingsTarget = "microphone" | "accessibility";

export interface OsReadinessStatus {
  platform: NodeJS.Platform;
  isPackaged: boolean;
  micPermission: MicPermissionStatus;
  accessibilityGranted: boolean;
  accessibilityRequired: boolean;
  hotkeyReady: boolean;
  hotkeyError?: string;
  launchAtLoginSupported: boolean;
  launchAtLoginActive: boolean;
  hasSpeechKey: boolean;
  hasTransformKey: boolean;
}

export interface DictationDebugTelemetry {
  audioDurationMs: number;
  audioBytes: number;
  sttMs: number;
  transformMs: number;
  pasteMs: number;
  endToEndMs: number;
  targetApp?: string;
  matchedRuleLabel?: string;
  activeCustomStyleName?: string;
  effectiveLanguage: string;
  effectiveScript: OutputScript;
  effectiveStyle: WritingStyle;
  speechProvider?: string;
  transformProvider?: string;
  insertionMethod: InsertionMethod;
}

export type KeySource = "keychain" | "env" | "missing";
export type ApiKeySourceMap = Record<ApiKeyProvider, KeySource>;

export interface ImportEnvKeysResult {
  canceled: boolean;
  importedProviders: ApiKeyProvider[];
  sources?: ApiKeySourceMap;
  error?: string;
}

export interface DictateAudioPayload {
  wavBytes: Uint8Array;
  durationMs: number;
  speechModeOverride?: SpeechMode;
  autoInsert?: boolean;
  targetAppLabel?: string;
}

export interface InsertionOutcome {
  attempted: boolean;
  ok: boolean;
  method: InsertionMethod;
  error?: string;
}

export interface UndoInsertionResult {
  ok: boolean;
  reason?: string;
  undoneText?: string;
}

export type DictateIpcResult =
  | {
      ok: true;
      output: DictationPipelineOutput;
      insertion: InsertionOutcome;
      historyEntry?: DictationHistoryEntry;
      telemetry: DictationDebugTelemetry;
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
  { value: "AnyAlt", label: "Any Alt (Left or Right Alt)" },
  { value: "LeftAlt", label: "Left Alt" },
  { value: "F9", label: "F9" },
  { value: "F8", label: "F8" },
  { value: "F10", label: "F10" },
  { value: "RightCtrl", label: "Right Ctrl" },
  { value: "CapsLock", label: "Caps Lock (no OS suppression yet)" },
];

export const SUPPORTED_SAMJHAO_HOTKEY_OPTIONS: readonly HotkeyOption[] = [
  { value: "Alt+Q", label: "Alt + Q (recommended)" },
  { value: "Alt+Shift+E", label: "Alt + Shift + E" },
  { value: "Ctrl+Shift+E", label: "Ctrl + Shift + E" },
  { value: "Ctrl+Shift+S", label: "Ctrl + Shift + S" },
  { value: "F7", label: "F7" },
];

export const EXPLAIN_LEVEL_OPTIONS: ReadonlyArray<{
  id: ExplainLevel;
  label: string;
  shortLabel: string;
  desc: string;
}> = [
  {
    id: "hinglish",
    label: "Hinglish",
    shortLabel: "Hinglish",
    desc: "Natural conversational mix, zero jargon",
  },
  {
    id: "hindi",
    label: "Hindi",
    shortLabel: "Hindi",
    desc: "Clear, everyday Devanagari phrasing",
  },
  {
    id: "simple-english",
    label: "Plain",
    shortLabel: "Plain",
    desc: "Crisp, effortless English clarity",
  },
  {
    id: "eli5",
    label: "Simple",
    shortLabel: "Simple",
    desc: "Short lines with a relatable analogy",
  },
];

/**
 * Safe API exposed from Preload to the React UI via window.flowApi.
 */
export interface FlowDesktopApi {
  getAppInfo(): Promise<DesktopAppInfo>;
  copyText(text: string): Promise<boolean>;
  checkLocalEngines(): Promise<LocalEngineStatus>;
  getAutocorrectStats(): Promise<AutocorrectStats>;
  onAutocorrectStatsChanged(listener: (stats: AutocorrectStats) => void): () => void;
  getCustomAssets(): Promise<CustomAssetsInfo>;
  uploadCustomBackground(): Promise<CustomAssetUploadResult>;
  clearCustomBackground(): Promise<CustomAssetsInfo>;
  uploadCustomFont(): Promise<CustomAssetUploadResult>;
  clearCustomFont(): Promise<CustomAssetsInfo>;
  getSettings(): Promise<AppSettings>;
  updateSettings(patch: Partial<AppSettings>): Promise<AppSettings>;
  resetSettings(): Promise<AppSettings>;
  getKeyStatus(): Promise<ApiKeyStatus>;
  getKeySources(): Promise<ApiKeySourceMap>;
  setApiKey(provider: ApiKeyProvider, apiKey: string): Promise<ApiKeySourceMap>;
  deleteApiKey(provider: ApiKeyProvider): Promise<ApiKeySourceMap>;
  importEnvKeysFile(): Promise<ImportEnvKeysResult>;
  listDictionary(): Promise<DictionaryEntry[]>;
  addDictionaryEntry(entry: NewDictionaryEntry): Promise<DictionaryEntry>;
  deleteDictionaryEntry(id: string): Promise<void>;
  listHistory(limit?: number): Promise<DictationHistoryEntry[]>;
  updateHistoryEntry(id: string, finalText: string): Promise<DictationHistoryEntry | undefined>;
  deleteHistoryEntry(id: string): Promise<void>;
  clearHistory(): Promise<void>;
  listCustomStyles(): Promise<CustomStyle[]>;
  addCustomStyle(style: NewCustomStyle): Promise<CustomStyle>;
  deleteCustomStyle(id: string): Promise<void>;
  listAppRules(): Promise<AppStyleRule[]>;
  addAppRule(rule: NewAppStyleRule): Promise<AppStyleRule>;
  setAppRuleEnabled(id: string, enabled: boolean): Promise<void>;
  deleteAppRule: (id: string) => Promise<void>;
  getLastActiveWindow(): Promise<ActiveWindowInfo | undefined>;
  getHotkeyStatus(): Promise<HotkeyStatus>;
  toggleManualRecording(): Promise<void>;
  syncRecordingState(isRecording: boolean): Promise<void>;
  getMicPermission(): Promise<MicPermissionStatus>;
  requestMicPermission(): Promise<boolean>;
  getOsReadiness(): Promise<OsReadinessStatus>;
  openOsPrivacySettings(target: PrivacySettingsTarget): Promise<boolean>;
  dictateAudio(payload: DictateAudioPayload): Promise<DictateIpcResult>;
  undoLastDictation(): Promise<UndoInsertionResult>;
  getPillState(): Promise<PillViewState>;
  reportPillState(status: PillStatus, message?: string): Promise<void>;
  setPillInteractive(interactive: boolean): void;
  sendAudioLevel(level: number): void;
  cyclePillLanguage(): Promise<AppSettings>;
  cyclePillStyle(): Promise<AppSettings>;
  openMainWindow(): Promise<void>;
  getSamjhaoState(): Promise<SamjhaoViewState>;
  closeSamjhaoCard(): Promise<void>;
  setSamjhaoLevel(level: ExplainLevel): Promise<void>;
  retrySamjhao(): Promise<void>;
  explainSamjhaoText(text: string, level?: ExplainLevel): Promise<SamjhaoViewState>;
  followUpSamjhaoText(question: string): Promise<void>;
  followUpSamjhaoVoice(wavBytes: Uint8Array, durationMs: number): Promise<void>;
  setSamjhaoInteractionPause(paused: boolean): void;
  setSamjhaoCardHeight(heightPx: number): void;
  dragSamjhaoCardBy(dx: number, dy: number): void;
  onSettingsChanged(listener: (settings: AppSettings) => void): () => void;
  onHotkeyStatusChanged(listener: (status: HotkeyStatus) => void): () => void;
  onRecordingCommand(listener: (command: RecordingCommand) => void): () => void;
  onHistoryChanged(listener: () => void): () => void;
  onUndoNotice(listener: (result: UndoInsertionResult) => void): () => void;
  onPillStateChanged(listener: (state: PillViewState) => void): () => void;
  onSamjhaoStateChanged(listener: (state: SamjhaoViewState) => void): () => void;
  onSamjhaoChunk(listener: (chunk: SamjhaoStreamChunkEvent) => void): () => void;
  getMeetingState(): Promise<MeetingViewState>;
  startMeeting(mode?: MeetingMode): Promise<MeetingViewState>;
  pauseMeeting(): Promise<MeetingViewState>;
  resumeMeeting(): Promise<MeetingViewState>;
  stopMeeting(): Promise<MeetingViewState>;
  discardMeeting(): Promise<MeetingViewState>;
  pushMeetingAudio(track: MeetingTrackRole, int16Bytes: Uint8Array): void;
  toggleMeetingImportant(segmentId?: string): Promise<MeetingViewState>;
  renameMeetingSpeaker(speakerId: string, name: string): Promise<MeetingViewState>;
  setMeetingOutputTarget(outputLanguage: string, outputScript: OutputScript): Promise<MeetingViewState>;
  setMeetingVoiceControls(controls: { muted?: boolean; volume?: number }): Promise<MeetingViewState>;
  setMeetingCloningConsent(accepted: boolean): Promise<MeetingViewState>;
  enrollMyVoice(wavBytes: Uint8Array, name: string, language?: string): Promise<VoiceEnrollmentResult>;
  clearMyVoice(): Promise<AppSettings>;
  reportMeetingCatchingUp(droppedCount: number): void;
  saveMeetingRecord(): Promise<SavedMeetingRecord | undefined>;
  listSavedMeetings(limit?: number): Promise<SavedMeetingRecord[]>;
  deleteSavedMeeting(id: string): Promise<void>;
  exportMeetingMarkdown(): Promise<MeetingExportResult>;
  exportMeetingPdf(): Promise<MeetingExportResult>;
  setMeetingOverlayCollapsed(collapsed: boolean): void;
  dragMeetingOverlayBy(dx: number, dy: number): void;
  setMeetingOverlayHeight(heightPx: number): void;
  onMeetingStateChanged(listener: (state: MeetingViewState) => void): () => void;
  onMeetingCommand(listener: (command: MeetingCommand) => void): () => void;
  onMeetingPlayAudio(listener: (event: MeetingPlayAudioEvent) => void): () => void;
}
