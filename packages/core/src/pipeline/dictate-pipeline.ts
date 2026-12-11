import {
  applyDictionaryReplacements,
  buildKeytermsList,
  type DictionaryEntry,
} from "../dictionary/dictionary.js";
import { SAME_AS_SPOKEN_CODE } from "../languages/supported.js";
import { chooseSmartSpeechPlan } from "../prompts/transform-prompt.js";
import { orderSpeechProviders, transcribeWithFallback } from "../providers/fallback-stt.js";
import { transformWithFallback } from "../providers/fallback-text.js";
import type { TextTransformProvider } from "../providers/text-types.js";
import type { SpeechMode, SpeechProvider } from "../providers/types.js";
import type { AppSettings } from "../types/settings.js";

export interface DictationPipelineInput {
  audioWav: Uint8Array;
  durationMs: number;
  settings: Pick<
    AppSettings,
    | "outputLanguage"
    | "outputScript"
    | "writingStyle"
    | "correctionLevel"
    | "providerPreference"
  >;
  dictionary?: readonly DictionaryEntry[];
  speechProviders: readonly SpeechProvider[];
  textProviders: readonly TextTransformProvider[];
  /** Optional custom writing style instructions layered onto the LLM transform prompt. */
  customStyleInstructions?: string;
  /** Optional explicit STT mode override (for testing/evaluation). */
  speechModeOverride?: SpeechMode;
}

export interface DictationLatencyBreakdown {
  sttMs: number;
  transformMs: number;
  totalMs: number;
}

export interface DictationPipelineOutput {
  rawTranscript: string;
  finalText: string;
  detectedLanguage?: string;
  speechProviderId: string;
  speechProviderName: string;
  speechModel: string;
  transformProviderId?: string;
  transformProviderName?: string;
  transformModel?: string;
  skippedTransform: boolean;
  usedFallback: boolean;
  fallbackNotices: string[];
  latency: DictationLatencyBreakdown;
}

/**
 * Runs the complete voice pipeline:
 * Audio -> SpeechProvider (with fallback) -> TextTransformProvider (if needed) -> Dictionary pass.
 */
export async function runDictationPipeline(
  input: DictationPipelineInput
): Promise<DictationPipelineOutput> {
  const startedAt = Date.now();
  const dictionary = input.dictionary ?? [];
  const keyterms = buildKeytermsList(dictionary, 50);

  const orderedSpeech = orderSpeechProviders(
    input.speechProviders,
    input.settings.providerPreference
  );
  const primarySpeechId = orderedSpeech[0]?.id ?? "none";
  const plan = chooseSmartSpeechPlan(
    {
      outputLanguage: input.settings.outputLanguage,
      outputScript: input.settings.outputScript,
      correctionLevel: input.settings.correctionLevel,
      customStyleInstructions: input.customStyleInstructions,
    },
    primarySpeechId
  );
  const requestedMode = input.speechModeOverride ?? plan.mode;

  const sttOutput = await transcribeWithFallback(
    input.speechProviders,
    {
      audioWav: input.audioWav,
      durationMs: input.durationMs,
      mode: requestedMode,
      keyterms,
    },
    input.settings.providerPreference
  );

  const fallbackNotices: string[] = [];
  if (sttOutput.fallbackNotice) {
    fallbackNotices.push(sttOutput.fallbackNotice);
  }

  const rawTranscript = sttOutput.result.text.trim();
  if (!rawTranscript) {
    return {
      rawTranscript: "",
      finalText: "",
      detectedLanguage: sttOutput.result.detectedLanguage,
      speechProviderId: sttOutput.result.providerId,
      speechProviderName: sttOutput.result.providerName,
      speechModel: sttOutput.result.model,
      skippedTransform: true,
      usedFallback: sttOutput.usedFallback,
      fallbackNotices,
      latency: {
        sttMs: sttOutput.result.latencyMs,
        transformMs: 0,
        totalMs: Date.now() - startedAt,
      },
    };
  }

  // Only skip the LLM pass if the winning STT provider actually satisfied the 1-step plan
  const sarvamSatisfiedOneStep =
    plan.canSkipTransform &&
    !input.speechModeOverride &&
    (sttOutput.result.providerId === "sarvam" ||
      (input.settings.outputLanguage === SAME_AS_SPOKEN_CODE &&
        input.settings.outputScript === "native"));

  if (sarvamSatisfiedOneStep) {
    const finalText = applyDictionaryReplacements(rawTranscript, dictionary);
    return {
      rawTranscript,
      finalText,
      detectedLanguage: sttOutput.result.detectedLanguage,
      speechProviderId: sttOutput.result.providerId,
      speechProviderName: sttOutput.result.providerName,
      speechModel: sttOutput.result.model,
      skippedTransform: true,
      usedFallback: sttOutput.usedFallback,
      fallbackNotices,
      latency: {
        sttMs: sttOutput.result.latencyMs,
        transformMs: 0,
        totalMs: Date.now() - startedAt,
      },
    };
  }

  const transformOutput = await transformWithFallback(
    input.textProviders,
    {
      rawText: rawTranscript,
      detectedLanguage: sttOutput.result.detectedLanguage,
      outputLanguage: input.settings.outputLanguage,
      outputScript: input.settings.outputScript,
      writingStyle: input.settings.writingStyle,
      correctionLevel: input.settings.correctionLevel,
      customStyleInstructions: input.customStyleInstructions,
      dictionary,
    },
    input.settings.providerPreference
  );

  if (transformOutput.fallbackNotice) {
    fallbackNotices.push(transformOutput.fallbackNotice);
  }

  const finalText = applyDictionaryReplacements(
    transformOutput.result.text,
    dictionary
  );

  return {
    rawTranscript,
    finalText,
    detectedLanguage: sttOutput.result.detectedLanguage,
    speechProviderId: sttOutput.result.providerId,
    speechProviderName: sttOutput.result.providerName,
    speechModel: sttOutput.result.model,
    transformProviderId: transformOutput.result.providerId,
    transformProviderName: transformOutput.result.providerName,
    transformModel: transformOutput.result.model,
    skippedTransform: false,
    usedFallback: sttOutput.usedFallback || transformOutput.usedFallback,
    fallbackNotices,
    latency: {
      sttMs: sttOutput.result.latencyMs,
      transformMs: transformOutput.result.latencyMs,
      totalMs: Date.now() - startedAt,
    },
  };
}
