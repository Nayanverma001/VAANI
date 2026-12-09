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
