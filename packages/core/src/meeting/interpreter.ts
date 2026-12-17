import { stripThinkTags } from "../explain/explain-service.js";
import { transformWithFallback } from "../providers/fallback-text.js";
import {
  cleanModelOutputText,
  type TextTransformProvider,
} from "../providers/text-types.js";
import { ProviderError } from "../providers/types.js";
import {
  buildInterpretPrompt,
  shouldSkipInterpretation,
} from "../prompts/interpret-prompt.js";
import type { OutputScript } from "../types/dictation.js";
import type { ProviderPreference } from "../types/settings.js";

export interface InterpretSegmentInput {
  text: string;
  detectedLanguage: string;
  targetLanguage: string;
  targetScript: OutputScript;
  previousSegments?: ReadonlyArray<{
    speakerLabel: string;
    text: string;
  }>;
  preference?: ProviderPreference;
}

export interface InterpretSegmentResult {
  translatedText?: string;
  skippedTranslation: boolean;
  latencyMs: number;
  providerName?: string;
  errorNote?: string;
}

/**
 * Interprets a single spoken meeting phrase into the target language/script using
 * configured fast LLM providers, skipping redundant translation cleanly and
 * degrading gracefully to the original caption on offline/provider errors.
 */
export async function interpretSegmentWithFallback(
  input: InterpretSegmentInput,
  providers: readonly TextTransformProvider[]
): Promise<InterpretSegmentResult> {
  const trimmed = input.text.trim();
  if (!trimmed) {
    return { skippedTranslation: true, latencyMs: 0 };
  }

  if (
    shouldSkipInterpretation({
      detectedLanguage: input.detectedLanguage,
      text: trimmed,
      targetLanguage: input.targetLanguage,
      targetScript: input.targetScript,
    })
  ) {
    return {
      skippedTranslation: true,
      latencyMs: 0,
    };
  }

  const startedAt = Date.now();
  const prompt = buildInterpretPrompt({
    text: trimmed,
    detectedLanguage: input.detectedLanguage,
    targetLanguage: input.targetLanguage,
    targetScript: input.targetScript,
    previousSegments: input.previousSegments,
  });

  try {
    const out = await transformWithFallback(
      providers,
      {
        rawText: trimmed,
        detectedLanguage: input.detectedLanguage,
        outputLanguage: input.targetLanguage,
        outputScript: input.targetScript,
        writingStyle: "casual",
        correctionLevel: "light",
        promptOverride: {
          systemInstruction: prompt.systemInstruction,
          userPrompt: prompt.userPrompt,
        },
      },
      input.preference ?? "global"
    );

    const cleaned = cleanModelOutputText(stripThinkTags(out.result.text));
    if (!cleaned) {
      return {
        skippedTranslation: false,
        latencyMs: Date.now() - startedAt,
        errorNote: "Translation returned empty text — showing original.",
      };
    }

    return {
      translatedText: cleaned,
      skippedTranslation: false,
      latencyMs: Date.now() - startedAt,
      providerName: out.result.providerName,
    };
  } catch (error) {
    return {
      skippedTranslation: false,
      latencyMs: Date.now() - startedAt,
      errorNote:
        error instanceof ProviderError
          ? error.userMessage
          : "Translation temporarily unavailable — showing original.",
    };
  }
}
