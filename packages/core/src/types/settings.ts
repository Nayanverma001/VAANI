import { findLanguageByCode, SAME_AS_SPOKEN_CODE } from "../languages/supported.js";
import type { CorrectionLevel, OutputScript, WritingStyle } from "./dictation.js";
import { VALID_EXPLAIN_LEVELS, type ExplainLevel } from "./explain.js";
import { VALID_MEETING_MODES, type MeetingMode } from "./meeting.js";

/**
 * How the global dictation hotkey behaves.
 * - "hold": Hold the key to talk, release to transcribe and type.
 * - "toggle": Tap once to start recording, tap again to stop.
 */
export type HotkeyMode = "hold" | "toggle";

/**
 * UI color theme preference.
 * - "daylight": Bright Pearl/Slate light theme (default)
 * - "paper": Warm Cream editorial theme
 * - "ocean": Calm twilight slate-navy theme
 * - "dark": Deep Obsidian night theme
 * - "light": Legacy alias resolved cleanly as daylight
 * - "system": Follow OS dark/light preference (daylight vs ocean)
 */
export type ThemeMode =
  | "system"
  | "light"
  | "daylight"
  | "paper"
  | "ocean"
  | "dark";

/**
 * Interactive animated canvas background across Vaani views.
 */
export type BackgroundStyle =
  | "shape-waves"
  | "soft-aurora"
  | "lightfall"
  | "galaxy"
  | "gradient-ascii"
  | "minimal";

/**
 * Bundled typography personality presets across display headings and UI text.
 */
export type FontStyle =
  | "signature"
  | "modern"
  | "editorial"
  | "tech"
  | "expressive"
  | "nightshade"
  | "handwritten"
  | "story";

/**
 * Interactive 3D/shader voice visualizer styles on the Studio console.
 */
export type OrbStyle = "aura" | "wireframe" | "fog";

/**
 * Routing preference across speech/text providers.
 * - "auto": India-first (Sarvam) for supported Indic languages, global fallback otherwise.
 * - "sarvam": Prefer Sarvam AI first.
 * - "global": Prefer global STT + fast LLM first.
 */
export type ProviderPreference = "auto" | "sarvam" | "global";

/**
 * Supported external API providers whose keys live in the OS keychain.
 */
export type ApiKeyProvider = "sarvam" | "groq" | "gemini" | "openai" | "deepgram";

export const API_KEY_PROVIDERS: readonly ApiKeyProvider[] = [
  "sarvam",
  "groq",
  "gemini",
  "openai",
  "deepgram",
];

/**
 * Persistent user settings stored locally in SQLite.
 */
export interface AppSettings {
  /** Target output language code (for example "en", "hi", "ta") or "auto" for same-as-spoken. */
  outputLanguage: string;
  /** Target writing script ("native" script vs "roman" Hinglish/Tanglish style). */
  outputScript: OutputScript;
  /** Tone applied to the final text. */
  writingStyle: WritingStyle;
  /** How much the model may edit wording. */
  correctionLevel: CorrectionLevel;
  /** Global dictation hotkey name (for example "RightAlt" or "F9"). */
  hotkey: string;
  /** Whether the hotkey uses hold-to-talk or tap-to-toggle. */
  hotkeyMode: HotkeyMode;
  /** Preferred audio input device ID ("default" uses OS default mic). */
  micDeviceId: string;
  /** App theme preference. */
  theme: ThemeMode;
  /** Primary UI & shader accent hex color (for example "#2563eb"). */
  accentColor: string;
  /** Interactive background visual preset rendered across tabs. */
  backgroundStyle: BackgroundStyle;
  /** Bundled typography preset applied live across the workspace. */
  fontStyle: FontStyle;
  /** Interactive Studio orb style ("aura" | "wireframe" | "fog"). */
  orbStyle: OrbStyle;
  /** Whether completed dictations are automatically pasted at the active cursor. */
  autoPaste: boolean;
  /** Whether completed dictations are saved to local history. */
  saveHistory: boolean;
  /** Whether the app starts automatically when logging into the OS. */
  launchAtLogin: boolean;
  /** Provider routing preference. */
  providerPreference: ProviderPreference;
  /** Tracks whether first-run onboarding has been finished. */
  onboardingCompleted: boolean;
  /** Uses a lightweight 2D orb instead of the 3D WebGL scene. */
  lowPowerVisuals: boolean;
  /** Keeps the resting Wispr-style indicator capsule visible at the bottom of the screen. */
  showFloatingDock: boolean;
  /** Optional custom writing style preset ID currently selected by the user. */
  activeCustomStyleId?: string;
  /** Enables system-wide Samjhao explain-selection hotkey & floating card. */
  samjhaoEnabled: boolean;
  /** Global hotkey combo for triggering Samjhao explanation (for example "Alt+Q"). */
  samjhaoHotkey: string;
  /** Default explanation depth & style for Samjhao cards. */
  samjhaoLevel: ExplainLevel;
  /** Explanation output language ("follow" tracks dictation output language, or explicit code). */
  samjhaoOutputLanguage: string;
  /** Default operating mode when starting Meeting Interpreter. */
  meetingMode: MeetingMode;
  /** Target output language for Meeting Interpreter ("follow" tracks dictation, or language code). */
  meetingOutputLanguage: string;
  /** Target writing script for Meeting Interpreter captions & notes. */
  meetingOutputScript: OutputScript;
  /** Whether interpreted voice playback is enabled by default in voice mode. */
  meetingVoiceEnabled: boolean;
  /** Audio output device ID for local interpreted playback ("default" uses OS default). */
  meetingOutputDeviceId: string;
  /** Global hotkey combo to mark a live meeting phrase as important. */
  meetingMarkHotkey: string;
}

export const SUPPORTED_SAMJHAO_HOTKEYS = [
  "Alt+Q",
  "Alt+Shift+E",
  "Ctrl+Shift+E",
  "Ctrl+Shift+S",
  "F7",
] as const;

export const SUPPORTED_MEETING_MARK_HOTKEYS = [
  "Alt+M",
  "Ctrl+Shift+M",
  "F6",
] as const;

export const DEFAULT_APP_SETTINGS: AppSettings = {
  outputLanguage: "en",
  outputScript: "native",
  writingStyle: "casual",
  correctionLevel: "light",
  hotkey: "RightAlt",
  hotkeyMode: "hold",
  micDeviceId: "default",
  theme: "daylight",
  accentColor: "#2563eb",
  backgroundStyle: "shape-waves",
  fontStyle: "signature",
  orbStyle: "aura",
  autoPaste: true,
  saveHistory: true,
  launchAtLogin: false,
  providerPreference: "auto",
  onboardingCompleted: false,
  lowPowerVisuals: false,
  showFloatingDock: true,
  samjhaoEnabled: true,
  samjhaoHotkey: "Alt+Q",
  samjhaoLevel: "hinglish",
  samjhaoOutputLanguage: "follow",
  meetingMode: "transcribe",
  meetingOutputLanguage: "follow",
  meetingOutputScript: "native",
  meetingVoiceEnabled: false,
  meetingOutputDeviceId: "default",
  meetingMarkHotkey: "Alt+M",
};

const VALID_SCRIPTS = new Set<OutputScript>(["native", "roman"]);
const VALID_STYLES = new Set<WritingStyle>(["casual", "formal", "professional", "exact"]);
const VALID_CORRECTIONS = new Set<CorrectionLevel>(["raw", "light", "polished"]);
const VALID_HOTKEY_MODES = new Set<HotkeyMode>(["hold", "toggle"]);
const VALID_THEMES = new Set<ThemeMode>([
  "system",
  "light",
  "daylight",
  "paper",
  "ocean",
  "dark",
]);
const VALID_BACKGROUNDS = new Set<BackgroundStyle>([
  "shape-waves",
  "soft-aurora",
  "lightfall",
  "galaxy",
  "gradient-ascii",
  "minimal",
]);
const VALID_FONTS = new Set<FontStyle>([
  "signature",
  "modern",
  "editorial",
  "tech",
  "expressive",
  "nightshade",
  "handwritten",
  "story",
]);
const VALID_ORBS = new Set<OrbStyle>(["aura", "wireframe", "fog"]);
const VALID_SAMJHAO_HOTKEYS = new Set<string>(SUPPORTED_SAMJHAO_HOTKEYS);
const VALID_SAMJHAO_LEVELS = new Set<ExplainLevel>(VALID_EXPLAIN_LEVELS);
const VALID_MEETING_MODE_SET = new Set<MeetingMode>(VALID_MEETING_MODES);
const VALID_MEETING_MARK_HOTKEYS = new Set<string>(SUPPORTED_MEETING_MARK_HOTKEYS);

export function normalizeHexColor(
  raw: unknown,
  fallback = DEFAULT_APP_SETTINGS.accentColor
): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(trimmed);
  if (!match) return fallback;
  const hex = match[1]!;
  if (hex.length === 3) {
    return `#${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}`.toLowerCase();
  }
  return `#${hex.toLowerCase()}`;
}
const VALID_PROVIDERS = new Set<ProviderPreference>(["auto", "sarvam", "global"]);

/**
 * Merges a partial settings object onto safe defaults and normalizes invalid values.
 * For example, if English is selected, outputScript automatically stays "native".
 */
export function normalizeSettings(input: Partial<AppSettings>): AppSettings {
  const merged: AppSettings = {
    ...DEFAULT_APP_SETTINGS,
    ...input,
  };

  const rawLang = typeof merged.outputLanguage === "string"
    ? merged.outputLanguage.trim().toLowerCase()
    : DEFAULT_APP_SETTINGS.outputLanguage;

  const isSameAsSpoken = rawLang === SAME_AS_SPOKEN_CODE;
  const knownLang = findLanguageByCode(rawLang);
  const outputLanguage = isSameAsSpoken
    ? SAME_AS_SPOKEN_CODE
    : knownLang
      ? knownLang.code
      : rawLang || DEFAULT_APP_SETTINGS.outputLanguage;

  let outputScript: OutputScript = VALID_SCRIPTS.has(merged.outputScript)
    ? merged.outputScript
    : DEFAULT_APP_SETTINGS.outputScript;

  // English does not have a separate Roman script toggle
  if (outputLanguage === "en") {
    outputScript = "native";
  }

  const hotkey = typeof merged.hotkey === "string" && merged.hotkey.trim().length > 0
    ? merged.hotkey.trim()
    : DEFAULT_APP_SETTINGS.hotkey;

  const micDeviceId = typeof merged.micDeviceId === "string" && merged.micDeviceId.trim().length > 0
    ? merged.micDeviceId.trim()
    : DEFAULT_APP_SETTINGS.micDeviceId;

  const activeCustomStyleId =
    typeof merged.activeCustomStyleId === "string" &&
    merged.activeCustomStyleId.trim().length > 0
      ? merged.activeCustomStyleId.trim()
      : undefined;

  const rawSamjhaoLang =
    typeof merged.samjhaoOutputLanguage === "string"
      ? merged.samjhaoOutputLanguage.trim().toLowerCase()
      : DEFAULT_APP_SETTINGS.samjhaoOutputLanguage;
  const samjhaoLangMatch =
    rawSamjhaoLang === "follow" || rawSamjhaoLang === SAME_AS_SPOKEN_CODE
      ? rawSamjhaoLang
      : findLanguageByCode(rawSamjhaoLang)?.code;
  const samjhaoOutputLanguage = samjhaoLangMatch ?? DEFAULT_APP_SETTINGS.samjhaoOutputLanguage;

  let samjhaoHotkey =
    typeof merged.samjhaoHotkey === "string" &&
    VALID_SAMJHAO_HOTKEYS.has(merged.samjhaoHotkey.trim())
      ? merged.samjhaoHotkey.trim()
      : DEFAULT_APP_SETTINGS.samjhaoHotkey;

  if (samjhaoHotkey === hotkey) {
    samjhaoHotkey =
      SUPPORTED_SAMJHAO_HOTKEYS.find((candidate) => candidate !== hotkey) ??
      DEFAULT_APP_SETTINGS.samjhaoHotkey;
  }

  const rawMeetingLang =
    typeof merged.meetingOutputLanguage === "string"
      ? merged.meetingOutputLanguage.trim().toLowerCase()
      : DEFAULT_APP_SETTINGS.meetingOutputLanguage;
  const meetingLangMatch =
    rawMeetingLang === "follow" || rawMeetingLang === SAME_AS_SPOKEN_CODE
      ? rawMeetingLang
      : findLanguageByCode(rawMeetingLang)?.code;
  const meetingOutputLanguage =
    meetingLangMatch ?? DEFAULT_APP_SETTINGS.meetingOutputLanguage;

  let meetingOutputScript: OutputScript = VALID_SCRIPTS.has(
    merged.meetingOutputScript
  )
    ? merged.meetingOutputScript
    : DEFAULT_APP_SETTINGS.meetingOutputScript;
  if (meetingOutputLanguage === "en") {
    meetingOutputScript = "native";
  }

  const meetingMode: MeetingMode = VALID_MEETING_MODE_SET.has(merged.meetingMode)
    ? merged.meetingMode
    : DEFAULT_APP_SETTINGS.meetingMode;

  const meetingOutputDeviceId =
    typeof merged.meetingOutputDeviceId === "string" &&
    merged.meetingOutputDeviceId.trim().length > 0
      ? merged.meetingOutputDeviceId.trim()
      : DEFAULT_APP_SETTINGS.meetingOutputDeviceId;

  let meetingMarkHotkey =
    typeof merged.meetingMarkHotkey === "string" &&
    VALID_MEETING_MARK_HOTKEYS.has(merged.meetingMarkHotkey.trim())
      ? merged.meetingMarkHotkey.trim()
      : DEFAULT_APP_SETTINGS.meetingMarkHotkey;

  if (meetingMarkHotkey === hotkey || meetingMarkHotkey === samjhaoHotkey) {
    meetingMarkHotkey =
      SUPPORTED_MEETING_MARK_HOTKEYS.find(
        (candidate) => candidate !== hotkey && candidate !== samjhaoHotkey
      ) ?? DEFAULT_APP_SETTINGS.meetingMarkHotkey;
  }

  return {
    outputLanguage,
    outputScript,
    writingStyle: VALID_STYLES.has(merged.writingStyle)
      ? merged.writingStyle
      : DEFAULT_APP_SETTINGS.writingStyle,
    correctionLevel: VALID_CORRECTIONS.has(merged.correctionLevel)
      ? merged.correctionLevel
      : DEFAULT_APP_SETTINGS.correctionLevel,
    hotkey,
    hotkeyMode: VALID_HOTKEY_MODES.has(merged.hotkeyMode)
      ? merged.hotkeyMode
      : DEFAULT_APP_SETTINGS.hotkeyMode,
    micDeviceId,
    theme: VALID_THEMES.has(merged.theme) ? merged.theme : DEFAULT_APP_SETTINGS.theme,
    accentColor: normalizeHexColor(merged.accentColor, DEFAULT_APP_SETTINGS.accentColor),
    backgroundStyle: VALID_BACKGROUNDS.has(merged.backgroundStyle)
      ? merged.backgroundStyle
      : DEFAULT_APP_SETTINGS.backgroundStyle,
    fontStyle: VALID_FONTS.has(merged.fontStyle)
      ? merged.fontStyle
      : DEFAULT_APP_SETTINGS.fontStyle,
    orbStyle: VALID_ORBS.has(merged.orbStyle)
      ? merged.orbStyle
      : DEFAULT_APP_SETTINGS.orbStyle,
    autoPaste: Boolean(merged.autoPaste),
    saveHistory: Boolean(merged.saveHistory),
    launchAtLogin: Boolean(merged.launchAtLogin),
    providerPreference: VALID_PROVIDERS.has(merged.providerPreference)
      ? merged.providerPreference
      : DEFAULT_APP_SETTINGS.providerPreference,
    onboardingCompleted: Boolean(merged.onboardingCompleted),
    lowPowerVisuals: Boolean(merged.lowPowerVisuals),
    showFloatingDock:
      typeof merged.showFloatingDock === "boolean"
        ? merged.showFloatingDock
        : DEFAULT_APP_SETTINGS.showFloatingDock,
    samjhaoEnabled:
      typeof merged.samjhaoEnabled === "boolean"
        ? merged.samjhaoEnabled
        : DEFAULT_APP_SETTINGS.samjhaoEnabled,
    samjhaoHotkey,
    samjhaoLevel: VALID_SAMJHAO_LEVELS.has(merged.samjhaoLevel)
      ? merged.samjhaoLevel
      : DEFAULT_APP_SETTINGS.samjhaoLevel,
    samjhaoOutputLanguage,
    meetingMode,
    meetingOutputLanguage,
    meetingOutputScript,
    meetingVoiceEnabled: Boolean(merged.meetingVoiceEnabled),
    meetingOutputDeviceId,
    meetingMarkHotkey,
    ...(activeCustomStyleId ? { activeCustomStyleId } : {}),
  };
}
