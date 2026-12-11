import type {
  MicPermissionStatus,
  OsReadinessStatus,
  PrivacySettingsTarget,
} from "../shared/ipc.js";

export type { OsReadinessStatus, PrivacySettingsTarget };

export interface OsReadinessInput {
  platform: NodeJS.Platform;
  isPackaged: boolean;
  micPermission: MicPermissionStatus;
  accessibilityGranted: boolean;
  hotkeyReady: boolean;
  hotkeyError?: string;
  launchAtLoginSetting: boolean;
  osLoginItemOpenAtLogin: boolean;
  hasSpeechKey: boolean;
  hasTransformKey: boolean;
}

/**
 * Computes Electron login-item registration options cleanly per platform.
 * On Windows auto-start, appends "--hidden" so Flow wakes quietly in the tray.
 */
export function buildLoginItemOptions(
  openAtLogin: boolean,
  platform: NodeJS.Platform = process.platform
): { openAtLogin: boolean; args?: string[] } {
  if (platform === "win32") {
    return {
      openAtLogin,
      args: openAtLogin ? ["--hidden"] : [],
    };
  }
  return { openAtLogin };
}

/**
 * Returns true if the desktop app should start minimized to the tray on boot.
 */
export function shouldStartHidden(
  argv: readonly string[],
  platform: NodeJS.Platform,
  wasOpenedAtLogin: boolean
): boolean {
  if (argv.includes("--hidden")) {
    return true;
  }
  return platform === "darwin" && wasOpenedAtLogin;
}

/**
 * Resolves the OS deep-link URL to open privacy/permission settings for mic or accessibility.
 */
export function resolvePrivacySettingsUrl(
  target: PrivacySettingsTarget,
  platform: NodeJS.Platform = process.platform
): string | undefined {
  if (platform === "win32") {
    return target === "microphone" ? "ms-settings:privacy-microphone" : undefined;
  }
  if (platform === "darwin") {
    return target === "microphone"
      ? "x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone"
      : "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility";
  }
  return undefined;
}

/**
 * Aggregates OS permission, hotkey, API-key, and startup readiness for Onboarding and Settings.
 */
export function computeOsReadinessStatus(input: OsReadinessInput): OsReadinessStatus {
  const launchAtLoginSupported =
    input.platform === "win32" || input.platform === "darwin";

  const accessibilityRequired =
    input.platform === "darwin" && !input.accessibilityGranted;

  return {
    platform: input.platform,
    isPackaged: input.isPackaged,
    micPermission: input.micPermission,
    accessibilityGranted: input.platform === "darwin" ? input.accessibilityGranted : true,
    accessibilityRequired,
    hotkeyReady: input.hotkeyReady,
    hotkeyError: input.hotkeyError,
    launchAtLoginSupported,
    launchAtLoginActive: input.isPackaged
      ? input.osLoginItemOpenAtLogin
      : input.launchAtLoginSetting,
    hasSpeechKey: input.hasSpeechKey,
    hasTransformKey: input.hasTransformKey,
  };
}
