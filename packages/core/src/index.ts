export const APP_NAME = "Flow";
export const APP_VERSION = "0.1.0";

export type {
  CorrectionLevel,
  LanguageOption,
  OutputScript,
  WritingStyle,
} from "./types/dictation.js";

export type {
  ApiKeyProvider,
  AppSettings,
  HotkeyMode,
  ProviderPreference,
  ThemeMode,
} from "./types/settings.js";

export {
  API_KEY_PROVIDERS,
  DEFAULT_APP_SETTINGS,
  normalizeSettings,
} from "./types/settings.js";

export type {
  ApiKeyStatus,
  SecretStore,
  SettingsStore,
} from "./storage/settings-store.js";

export {
  SAME_AS_SPOKEN_CODE,
  SUPPORTED_LANGUAGES,
  findLanguageByCode,
} from "./languages/supported.js";

export type {
  AudioEvaluation,
  AudioEvaluationOptions,
  AudioLevels,
  AudioRejectionReason,
} from "./audio/wav.js";

export {
  TARGET_AUDIO_SAMPLE_RATE,
  calculateAudioLevels,
  downsampleFloat32,
  encodeWavMono16Bit,
  evaluateRecordedAudio,
} from "./audio/wav.js";

export type { HotkeyTransition } from "./hotkey/state-machine.js";
export { HotkeyStateMachine } from "./hotkey/state-machine.js";

export type {
  ProviderFailureCode,
  SpeechMode,
  SpeechProvider,
  SpeechTranscribeRequest,
  SpeechTranscribeResult,
} from "./providers/types.js";
export { ProviderError } from "./providers/types.js";

export {
  SARVAM_REST_MAX_DURATION_MS,
  SARVAM_STT_ENDPOINT,
  SARVAM_STT_MODEL,
  SarvamSpeechProvider,
} from "./providers/sarvam-stt.js";

export {
  GROQ_STT_ENDPOINT,
  GROQ_STT_MODEL,
  GroqSpeechProvider,
} from "./providers/groq-stt.js";

export type {
  FallbackTranscribeOutput,
  ProviderAttempt,
} from "./providers/fallback-stt.js";
export {
  orderSpeechProviders,
  transcribeWithFallback,
} from "./providers/fallback-stt.js";
