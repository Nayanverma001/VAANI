import type { LanguageOption } from "../types/dictation.js";

/**
 * Special output mode that cleans up speech in whatever language was spoken.
 */
export const SAME_AS_SPOKEN_CODE = "auto" as const;

/**
 * Core Indian and world languages supported in the searchable picker.
 */
export const SUPPORTED_LANGUAGES: readonly LanguageOption[] = [
  {
    code: "en",
    name: "English",
    nativeName: "English",
    supportsRomanScript: false,
    sarvamCode: "en-IN",
  },
  {
    code: "hi",
    name: "Hindi",
    nativeName: "हिन्दी",
    supportsRomanScript: true,
    sarvamCode: "hi-IN",
  },
  {
    code: "mr",
    name: "Marathi",
    nativeName: "मराठी",
    supportsRomanScript: true,
    sarvamCode: "mr-IN",
  },
  {
    code: "ta",
    name: "Tamil",
    nativeName: "தமிழ்",
    supportsRomanScript: true,
    sarvamCode: "ta-IN",
  },
  {
    code: "te",
    name: "Telugu",
    nativeName: "తెలుగు",
    supportsRomanScript: true,
    sarvamCode: "te-IN",
  },
  {
    code: "gu",
    name: "Gujarati",
    nativeName: "ગુજરાતી",
    supportsRomanScript: true,
    sarvamCode: "gu-IN",
  },
  {
    code: "bn",
    name: "Bengali",
    nativeName: "বাংলা",
    supportsRomanScript: true,
    sarvamCode: "bn-IN",
  },
  {
    code: "kn",
    name: "Kannada",
    nativeName: "ಕನ್ನಡ",
    supportsRomanScript: true,
    sarvamCode: "kn-IN",
  },
  {
    code: "ml",
    name: "Malayalam",
    nativeName: "മലയാളം",
    supportsRomanScript: true,
    sarvamCode: "ml-IN",
  },
  {
    code: "pa",
    name: "Punjabi",
    nativeName: "ਪੰਜਾਬੀ",
    supportsRomanScript: true,
    sarvamCode: "pa-IN",
  },
  {
    code: "od",
    name: "Odia",
    nativeName: "ଓଡ଼ିଆ",
    supportsRomanScript: true,
    sarvamCode: "od-IN",
  },
  {
    code: "es",
    name: "Spanish",
    nativeName: "Español",
    supportsRomanScript: false,
  },
  {
    code: "fr",
    name: "French",
    nativeName: "Français",
    supportsRomanScript: false,
  },
  {
    code: "de",
    name: "German",
    nativeName: "Deutsch",
    supportsRomanScript: false,
  },
  {
    code: "pt",
    name: "Portuguese",
    nativeName: "Português",
    supportsRomanScript: false,
  },
  {
    code: "it",
    name: "Italian",
    nativeName: "Italiano",
    supportsRomanScript: false,
  },
  {
    code: "ar",
    name: "Arabic",
    nativeName: "العربية",
    supportsRomanScript: false,
  },
  {
    code: "ja",
    name: "Japanese",
    nativeName: "日本語",
    supportsRomanScript: false,
  },
  {
    code: "ko",
    name: "Korean",
    nativeName: "한국어",
    supportsRomanScript: false,
  },
  {
    code: "zh",
    name: "Chinese",
    nativeName: "中文",
    supportsRomanScript: false,
  },
];

/**
 * Finds a supported language by its short code (case-insensitive).
 * Returns undefined if the code is not in the built-in list.
 */
export function findLanguageByCode(code: string): LanguageOption | undefined {
  const normalized = code.trim().toLowerCase();
  return SUPPORTED_LANGUAGES.find((lang) => lang.code === normalized);
}

/**
 * Checks whether a language code is supported natively by Sarvam's Indian+English models.
 */
export function isSarvamSupportedLanguage(code: string): boolean {
  if (code.trim().toLowerCase() === SAME_AS_SPOKEN_CODE) {
    return true;
  }
  return Boolean(findLanguageByCode(code)?.sarvamCode);
}
