export const APP_NAME = "Flow";
export const APP_VERSION = "0.1.0";

export type {
  CorrectionLevel,
  LanguageOption,
  OutputScript,
  WritingStyle,
} from "./types/dictation.js";

export {
  SAME_AS_SPOKEN_CODE,
  SUPPORTED_LANGUAGES,
  findLanguageByCode,
} from "./languages/supported.js";
