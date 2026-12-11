import type { CorrectionLevel, OutputScript, WritingStyle } from "./dictation.js";
import { normalizeSettings, type AppSettings } from "./settings.js";

/**
 * Snapshot of the OS foreground application at dictation time.
 */
export interface ActiveWindowInfo {
  /** Normalized app/executable name (e.g. "WhatsApp", "Code", "chrome"). */
  appName: string;
  /** Current foreground window title (e.g. "Gmail - Inbox - Google Chrome"). */
  windowTitle: string;
  /** Optional full executable path on desktop. */
  processPath?: string;
}

/**
 * User-created reusable tone/formatting preset.
 */
export interface CustomStyle {
  id: string;
  name: string;
  baseStyle: WritingStyle;
  instructions: string;
  createdAt: string;
}

export interface NewCustomStyle {
  name: string;
  baseStyle?: WritingStyle;
  instructions: string;
}

/**
 * Automatic override rule applied when dictating inside a matching app or window title.
 */
export interface AppStyleRule {
  id: string;
  /** Case-insensitive match string checked against app name and window title. */
  appPattern: string;
  /** Friendly display label (e.g. "WhatsApp", "VS Code", "Gmail"). */
  label: string;
  writingStyle?: WritingStyle;
  customStyleId?: string;
  outputLanguage?: string;
  outputScript?: OutputScript;
  correctionLevel?: CorrectionLevel;
  enabled: boolean;
  createdAt: string;
}

export interface NewAppStyleRule {
  appPattern: string;
  label?: string;
  writingStyle?: WritingStyle;
  customStyleId?: string;
  outputLanguage?: string;
  outputScript?: OutputScript;
  correctionLevel?: CorrectionLevel;
  enabled?: boolean;
}

export interface ResolvedDictationConfig {
  effectiveSettings: AppSettings;
  matchedRule?: AppStyleRule;
  activeCustomStyle?: CustomStyle;
  customStyleInstructions?: string;
  targetAppLabel?: string;
}

const BROWSER_APP_NAMES = new Set([
  "chrome",
  "msedge",
  "firefox",
  "brave",
  "opera",
  "arc",
]);

/**
 * Formats a concise human-readable app label from an ActiveWindowInfo snapshot.
 */
export function formatActiveAppLabel(
  windowInfo: ActiveWindowInfo | null | undefined
): string | undefined {
  if (!windowInfo) return undefined;
  const app = windowInfo.appName.trim();
  const title = windowInfo.windowTitle.trim();
  if (!app && !title) return undefined;

  // For web browsers, include the concise page prefix when available (e.g. "WhatsApp (chrome)")
  if (app && BROWSER_APP_NAMES.has(app.toLowerCase()) && title) {
    const shortTitle = (title.split(/\s[-—|]\s/)[0] ?? "").trim();
    if (shortTitle && shortTitle.toLowerCase() !== app.toLowerCase()) {
      return `${shortTitle} (${app})`;
    }
  }

  return app || title;
}

/**
 * Finds the best enabled AppStyleRule for the given foreground window.
 * Prefers web-app title matches inside browsers, otherwise exact app name -> app substring -> title substring,
 * breaking ties by longest (most specific) pattern.
 */
export function matchAppStyleRule(
  windowInfo: ActiveWindowInfo | null | undefined,
  rules: readonly AppStyleRule[]
): AppStyleRule | undefined {
  if (!windowInfo || rules.length === 0) return undefined;

  const appLower = windowInfo.appName.trim().toLowerCase();
  const titleLower = windowInfo.windowTitle.trim().toLowerCase();
  if (!appLower && !titleLower) return undefined;

  const isBrowser = Boolean(appLower && BROWSER_APP_NAMES.has(appLower));
  let bestRule: AppStyleRule | undefined;
  let bestScore = -1;

  for (const rule of rules) {
    if (!rule.enabled) continue;
    const pattern = rule.appPattern.trim().toLowerCase();
    if (!pattern) continue;

    let tier = 0;
    if (isBrowser && titleLower && titleLower.includes(pattern) && !BROWSER_APP_NAMES.has(pattern)) {
      // Specific web-app tab rule ("whatsapp", "gmail") beats generic browser rule ("chrome")
      tier = 3_500;
    } else if (appLower && appLower === pattern) {
      tier = 3_000;
    } else if (appLower && appLower.includes(pattern)) {
      tier = 2_000;
    } else if (titleLower && titleLower.includes(pattern)) {
      tier = 1_000;
    }

    if (tier === 0) continue;

    const score = tier + pattern.length;
    if (score > bestScore) {
      bestScore = score;
      bestRule = rule;
    }
  }

  return bestRule;
}

/**
 * Resolves effective dictation settings by applying any matching per-app rule
 * and active custom writing style on top of the user's base settings.
 */
export function resolveEffectiveDictationConfig(
  baseSettings: AppSettings,
  options?: {
    activeWindow?: ActiveWindowInfo | null;
    appRules?: readonly AppStyleRule[];
    customStyles?: readonly CustomStyle[];
  }
): ResolvedDictationConfig {
  const customStyles = options?.customStyles ?? [];
  const appRules = options?.appRules ?? [];
  const matchedRule = matchAppStyleRule(options?.activeWindow, appRules);

  const customStyleId =
    matchedRule?.customStyleId ?? baseSettings.activeCustomStyleId;
  const activeCustomStyle = customStyleId
    ? customStyles.find((style) => style.id === customStyleId)
    : undefined;

  const writingStyle =
    activeCustomStyle?.baseStyle ??
    matchedRule?.writingStyle ??
    baseSettings.writingStyle;

  const effectiveSettings = normalizeSettings({
    ...baseSettings,
    writingStyle,
    outputLanguage: matchedRule?.outputLanguage ?? baseSettings.outputLanguage,
    outputScript: matchedRule?.outputScript ?? baseSettings.outputScript,
    correctionLevel: matchedRule?.correctionLevel ?? baseSettings.correctionLevel,
    activeCustomStyleId: activeCustomStyle?.id,
  });

  const cleanInstructions = activeCustomStyle?.instructions.trim();

  return {
    effectiveSettings,
    matchedRule,
    activeCustomStyle,
    customStyleInstructions:
      cleanInstructions && cleanInstructions.length > 0
        ? cleanInstructions
        : undefined,
    targetAppLabel: formatActiveAppLabel(options?.activeWindow),
  };
}
