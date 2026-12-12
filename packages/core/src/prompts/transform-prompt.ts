import { SAME_AS_SPOKEN_CODE, findLanguageByCode } from "../languages/supported.js";
import { buildKeytermsList, type DictionaryEntry } from "../dictionary/dictionary.js";
import type { CorrectionLevel, OutputScript, WritingStyle } from "../types/dictation.js";
import type { AppSettings } from "../types/settings.js";
import type { SpeechMode } from "../providers/types.js";

export interface PromptBuildInput {
  outputLanguage: string;
  outputScript: OutputScript;
  writingStyle: WritingStyle;
  correctionLevel: CorrectionLevel;
  customStyleInstructions?: string;
  dictionary?: readonly DictionaryEntry[];
  detectedInputLanguage?: string;
}

export interface BuiltTransformPrompt {
  systemInstruction: string;
  userPrompt: string;
}

/**
 * Decides the best STT mode and whether a second LLM cleanup step can be skipped
 * for ultra-low-latency raw dictation.
 */
export function chooseSmartSpeechPlan(
  settings: Pick<AppSettings, "outputLanguage" | "outputScript" | "correctionLevel"> & {
    customStyleInstructions?: string;
  },
  primarySpeechProviderId: string
): { mode: SpeechMode; canSkipTransform: boolean } {
  const hasCustomInstructions = Boolean(settings.customStyleInstructions?.trim());
  const isRaw = settings.correctionLevel === "raw" && !hasCustomInstructions;
  const isSarvam = primarySpeechProviderId === "sarvam";

  if (isRaw) {
    if (settings.outputLanguage === "en" && isSarvam) {
      return { mode: "translate", canSkipTransform: true };
    }
    if (settings.outputLanguage === SAME_AS_SPOKEN_CODE) {
      if (settings.outputScript === "roman" && isSarvam) {
        return { mode: "translit", canSkipTransform: true };
      }
      if (settings.outputScript === "native") {
        return { mode: "transcribe", canSkipTransform: true };
      }
    }
  }

  // Otherwise capture rich spoken text (code-mix aware on Sarvam) and let TextTransform format it
  return {
    mode: isSarvam ? "codemix" : "transcribe",
    canSkipTransform: false,
  };
}

/**
 * Builds strict instructions for cleaning up, formatting, and translating speech transcripts.
 */
export function buildTransformPrompt(
  rawText: string,
  options: PromptBuildInput
): BuiltTransformPrompt {
  const rules: string[] = [
    "You are a precision voice dictation formatter and translator.",
    "Output ONLY the final formatted text ready to type at the user's cursor.",
    "Never add explanations, greetings, labels, quotes, or new ideas not spoken by the user.",
    "If the transcript is a question or request (for example 'what time is the meeting'), format or translate the sentence itself — do NOT answer it.",
    "Format spoken email addresses, URLs, handles, numbers, dates, and currency naturally without stray spaces (for example 'john dot doe at gmail dot com' -> 'john.doe@gmail.com').",
  ];

  // Language & script instruction
  if (options.outputLanguage === SAME_AS_SPOKEN_CODE) {
    if (options.outputScript === "roman") {
      rules.push(
        "TARGET LANGUAGE & SCRIPT: Keep the exact language the user spoke, written in natural Roman / Latin script (for example Hinglish or Tanglish)."
      );
    } else {
      rules.push(
        "TARGET LANGUAGE & SCRIPT: Keep the exact language the user spoke, written in its standard native script."
      );
    }
  } else {
    const lang = findLanguageByCode(options.outputLanguage);
    const langName = lang?.name ?? options.outputLanguage;

    if (options.outputScript === "roman" && lang?.supportsRomanScript) {
      rules.push(
        `TARGET LANGUAGE & SCRIPT: ${langName} written in Roman / Latin script (conversational Hinglish/Tanglish style, keeping natural everyday English words where appropriate).`
      );
      rules.push(
        `MANDATORY TRANSLATION RULE: Regardless of whether the input is in another language (such as Tamil, Marathi, English, or Devanagari), you MUST translate its full meaning into natural Romanized ${langName}. Never leave untranslated words from another regional language.`
      );
    } else {
      rules.push(
        `TARGET LANGUAGE & SCRIPT: ${langName} (standard native script).`
      );
      rules.push(
        `MANDATORY TRANSLATION RULE: Regardless of whether the input is in Hindi, Hinglish, Tamil, or any other language, you MUST translate everything fully into ${langName}.`
      );
    }
  }

  // Correction level instruction
  if (options.correctionLevel === "raw") {
    rules.push(
      "Correction level RAW: translate or convert script accurately without embellishing."
    );
  } else if (options.correctionLevel === "light") {
    rules.push(
      "Correction level LIGHT: remove filler words (um, uh, like, matlab), fix grammar, spelling, and punctuation, while keeping the speaker's exact meaning (translated into the target language if different from input)."
    );
  } else {
    rules.push(
      "Correction level POLISHED: remove fillers, fix grammar and punctuation, and gently smooth awkward phrasing while preserving every original fact and intent."
    );
  }

  // Writing style instruction
  if (options.writingStyle === "casual") {
    rules.push("Style CASUAL: natural, friendly, conversational phrasing suited for chat/WhatsApp.");
  } else if (options.writingStyle === "formal") {
    rules.push("Style FORMAL: respectful, complete sentences with proper phrasing and no slang.");
  } else if (options.writingStyle === "professional") {
    rules.push(
      "Style PROFESSIONAL: crisp, clear, workplace and email-ready phrasing."
    );
  } else {
    rules.push(
      "Style EXACT WORDS: stay as literal and faithful to the speaker's wording as possible within the target language."
    );
  }

  const customInstructions = options.customStyleInstructions?.trim();
  if (customInstructions) {
    rules.push(
      `CUSTOM USER STYLE INSTRUCTIONS (apply these consistently while preserving all facts): ${customInstructions}`
    );
  }

  // Personal dictionary terms
  const terms = options.dictionary ? buildKeytermsList(options.dictionary, 50) : [];
  if (terms.length > 0) {
    rules.push(
      `Always use these exact spellings/capitalizations if relevant: ${terms.join(", ")}.`
    );
  }

  if (options.detectedInputLanguage) {
    rules.push(`Detected spoken language hint: ${options.detectedInputLanguage}.`);
  }

  return {
    systemInstruction: rules.join("\n"),
    userPrompt: rawText.trim(),
  };
}
