import type { ApiKeyProvider, ApiKeyStatus, AppSettings } from "@flow/core";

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
  KEYS_SET: "flow:keys:set",
  KEYS_DELETE: "flow:keys:delete",
} as const;

export interface DesktopAppInfo {
  name: string;
  version: string;
  platform: NodeJS.Platform;
}

/**
 * Safe API exposed from Preload to the React UI via window.flowApi.
 */
export interface FlowDesktopApi {
  getAppInfo(): Promise<DesktopAppInfo>;
  getSettings(): Promise<AppSettings>;
  updateSettings(patch: Partial<AppSettings>): Promise<AppSettings>;
  resetSettings(): Promise<AppSettings>;
  getKeyStatus(): Promise<ApiKeyStatus>;
  setApiKey(provider: ApiKeyProvider, apiKey: string): Promise<ApiKeyStatus>;
  deleteApiKey(provider: ApiKeyProvider): Promise<ApiKeyStatus>;
  onSettingsChanged(listener: (settings: AppSettings) => void): () => void;
}
