import type { ApiKeyProvider, AppSettings } from "../types/settings.js";

/**
 * Contract for reading and saving non-secret user preferences.
 * Implemented by desktop (SQLite) and testable cleanly in memory.
 */
export interface SettingsStore {
  getSettings(): AppSettings;
  updateSettings(patch: Partial<AppSettings>): AppSettings;
  resetSettings(): AppSettings;
}

/**
 * Boolean map showing which providers currently have a saved API key.
 * Keeping raw secrets out of the UI reduces accidental exposure.
 */
export type ApiKeyStatus = Record<ApiKeyProvider, boolean>;

/**
 * Contract for OS-encrypted API key storage (for example Electron safeStorage).
 */
export interface SecretStore {
  isAvailable(): boolean;
  getKeyStatus(): ApiKeyStatus;
  setKey(provider: ApiKeyProvider, apiKey: string): void;
  deleteKey(provider: ApiKeyProvider): void;
}
