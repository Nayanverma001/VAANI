import {
  DEFAULT_STT_CHUNK_MS,
  splitWavIntoChunks,
} from "../audio/wav.js";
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

  const chunks = splitWavIntoChunks(
    input.audioWav,
    DEFAULT_STT_CHUNK_MS,
    input.durationMs
  );
  const isMultiChunk = chunks.length > 1;
  const sttStartedAt = Date.now();
  const chunkResults = await runWithConcurrency(chunks, 2, (chunk) =>
    transcribeWithFallback(
      input.speechProviders,
      {
        audioWav: chunk.wavBytes,
        durationMs: chunk.durationMs,
        mode: requestedMode,
        keyterms,
      },
      input.settings.providerPreference
    )
  );
  const sttWallMs = Math.max(
    Date.now() - sttStartedAt,
    chunkResults.reduce((max, item) => Math.max(max, item.result.latencyMs), 0)
  );

  const primaryStt = chunkResults[0]!;
  const fallbackNoticeSet = new Set<string>();
  let anySttFallback = false;
  let detectedLanguage = primaryStt.result.detectedLanguage;
  const transcriptParts: string[] = [];

  for (const item of chunkResults) {
    if (item.usedFallback) anySttFallback = true;
    if (item.fallbackNotice) fallbackNoticeSet.add(item.fallbackNotice);
    if (!detectedLanguage && item.result.detectedLanguage) {
      detectedLanguage = item.result.detectedLanguage;
    }
    const trimmed = item.result.text.trim();
    if (trimmed) {
      transcriptParts.push(trimmed);
    }
  }

  const fallbackNotices = Array.from(fallbackNoticeSet);
  const rawTranscript = transcriptParts.join(" ").trim();
  if (!rawTranscript) {
    return {
      rawTranscript: "",
      finalText: "",
      detectedLanguage,
      speechProviderId: primaryStt.result.providerId,
      speechProviderName: primaryStt.result.providerName,
      speechModel: primaryStt.result.model,
      skippedTransform: true,
      usedFallback: anySttFallback,
      fallbackNotices,
      latency: {
        sttMs: sttWallMs,
        transformMs: 0,
        totalMs: Date.now() - startedAt,
      },
    };
  }

  // Only skip the LLM pass for single-chunk clips where winning STT already formatted cleanly
  const sarvamSatisfiedOneStep =
    !isMultiChunk &&
    plan.canSkipTransform &&
    !input.speechModeOverride &&
    (primaryStt.result.providerId === "sarvam" ||
      (input.settings.outputLanguage === SAME_AS_SPOKEN_CODE &&
        input.settings.outputScript === "native"));

  if (sarvamSatisfiedOneStep) {
    const finalText = applyDictionaryReplacements(rawTranscript, dictionary);
    return {
      rawTranscript,
      finalText,
      detectedLanguage,
      speechProviderId: primaryStt.result.providerId,
      speechProviderName: primaryStt.result.providerName,
      speechModel: primaryStt.result.model,
      skippedTransform: true,
      usedFallback: anySttFallback,
      fallbackNotices,
      latency: {
        sttMs: sttWallMs,
        transformMs: 0,
        totalMs: Date.now() - startedAt,
      },
    };
  }

  const transformOutput = await transformWithFallback(
    input.textProviders,
    {
      rawText: rawTranscript,
      detectedLanguage,
      outputLanguage: input.settings.outputLanguage,
      outputScript: input.settings.outputScript,
      writingStyle: input.settings.writingStyle,
      correctionLevel: input.settings.correctionLevel,
      customStyleInstructions: input.customStyleInstructions,
      dictionary,
      timeoutMs: rawTranscript.length > 1200 ? 25_000 : undefined,
    },
    input.settings.providerPreference
  );

  if (transformOutput.fallbackNotice && !fallbackNoticeSet.has(transformOutput.fallbackNotice)) {
    fallbackNotices.push(transformOutput.fallbackNotice);
  }

  const finalText = applyDictionaryReplacements(
    transformOutput.result.text,
    dictionary
  );

  return {
    rawTranscript,
    finalText,
    detectedLanguage,
    speechProviderId: primaryStt.result.providerId,
    speechProviderName: primaryStt.result.providerName,
    speechModel: primaryStt.result.model,
    transformProviderId: transformOutput.result.providerId,
    transformProviderName: transformOutput.result.providerName,
    transformModel: transformOutput.result.model,
    skippedTransform: false,
    usedFallback: anySttFallback || transformOutput.usedFallback,
    fallbackNotices,
    latency: {
      sttMs: sttWallMs,
      transformMs: transformOutput.result.latencyMs,
      totalMs: Date.now() - startedAt,
    },
  };
}

async function runWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function nextTask(): Promise<void> {
    while (nextIndex < items.length) {
      const current = nextIndex;
      nextIndex += 1;
      const item = items[current]!;
      results[current] = await worker(item, current);
    }
  }

  const runners = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => nextTask()
  );
  await Promise.all(runners);
  return results;
}
