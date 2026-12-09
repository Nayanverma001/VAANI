/**
 * Script used for the typed output text.
 * - "native": Standard script of the language (for example, Devanagari for Hindi).
 * - "roman": Latin alphabet transliteration (for example, Hinglish like "kya haal hai").
 */
export type OutputScript = "native" | "roman";

/**
 * Tone preset applied when formatting the final text.
 */
export type WritingStyle = "casual" | "formal" | "professional" | "exact";

/**
 * How much the cleanup model is allowed to edit the spoken wording.
 */
export type CorrectionLevel = "raw" | "light" | "polished";

/**
 * Metadata describing a supported output language.
 */
export interface LanguageOption {
  /** Short language identifier used across the app (BCP-47 base code). */
  code: string;
  /** English display name shown in pickers. */
  name: string;
  /** Name written in the language's own script. */
  nativeName: string;
  /** Whether Romanized output (e.g., Hinglish / Tanglish) makes sense for this language. */
  supportsRomanScript: boolean;
  /** Optional regional code used by Sarvam AI APIs (e.g., "hi-IN"). */
  sarvamCode?: string;
}
