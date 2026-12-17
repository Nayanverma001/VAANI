import type { DictionaryEntry } from "../dictionary/dictionary.js";
import type { CorrectionLevel, OutputScript, WritingStyle } from "../types/dictation.js";

export interface TextTransformRequest {
  rawText: string;
  detectedLanguage?: string;
  outputLanguage: string;
  outputScript: OutputScript;
  writingStyle: WritingStyle;
  correctionLevel: CorrectionLevel;
  customStyleInstructions?: string;
  dictionary?: readonly DictionaryEntry[];
  /** Optional explicit prompt pair for non-dictation callers reusing text providers cleanly. */
  promptOverride?: {
    systemInstruction: string;
    userPrompt: string;
  };
  timeoutMs?: number;
}

export interface TextTransformResult {
  text: string;
  providerId: string;
  providerName: string;
  model: string;
  latencyMs: number;
}

/**
 * Contract for any LLM/translation provider converting raw transcript into final formatted text.
 */
export interface TextTransformProvider {
  readonly id: string;
  readonly displayName: string;
  transform(request: TextTransformRequest): Promise<TextTransformResult>;
}

/**
 * Removes accidental surrounding quotes that LLMs sometimes add around short utterances.
 */
export function cleanModelOutputText(text: string): string {
  const trimmed = text.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}
