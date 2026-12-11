import { tokenizeWords } from "../dictionary/learning.js";
import type { CorrectionLevel, OutputScript, WritingStyle } from "../types/dictation.js";
import type { ProviderPreference } from "../types/settings.js";

export interface EvalSampleCase {
  id: string;
  label: string;
  /** File name inside scripts/eval/samples/ (optional until user records WAV). */
  audioFile: string;
  /** Sample spoken text used to evaluate LLM cleanup routes when no WAV file exists yet. */
  fallbackTranscript: string;
  /** Ground-truth expected output text for WER/accuracy scoring. */
  expectedOutput: string;
  outputLanguage: string;
  outputScript: OutputScript;
  writingStyle: WritingStyle;
  correctionLevel: CorrectionLevel;
  spokenLanguageNote: string;
}

export interface EvalRouteSpec {
  id: string;
  label: string;
  preference: ProviderPreference;
  /** If set, pins specific speech+text pair instead of fallback chain. */
  speechProviderId: "sarvam" | "groq";
  textProviderId: "gemini" | "groq";
}

export interface EvalAccuracyResult {
  similarityPct: number;
  wordErrorRate: number;
  exactMatch: boolean;
  referenceWords: number;
  edits: number;
}

export interface EvalCostEstimate {
  speechUsd: number;
  transformUsd: number;
  totalUsd: number;
  totalInr: number;
}

export interface EvalCaseOutcome {
  caseId: string;
  caseLabel: string;
  routeId: string;
  routeLabel: string;
  inputSource: "wav" | "transcript-dry-run";
  ok: boolean;
  outputText: string;
  expectedOutput: string;
  sttMs: number;
  transformMs: number;
  totalMs: number;
  skippedTransform: boolean;
  accuracy: EvalAccuracyResult;
  estimatedCost: EvalCostEstimate;
  error?: string;
}

/**
 * Verified API reference rates (Dec 2026) used for transparent comparison estimates:
 * - Sarvam Saaras v4: ~INR 30/hr (~$0.36/hr pay-as-you-go at ~INR 85/USD)
 * - Groq Whisper Large v3 Turbo: $0.04/hr audio
 * - Gemini 3.5 Flash-Lite: $0.30 / 1M input tokens, $2.50 / 1M output tokens (paid tier; free tier $0)
 * - Groq Qwen 3.8 27B: $0.80 / 1M input tokens, $4.00 / 1M output tokens
 */
export const PROVIDER_REFERENCE_RATES = {
  usdToInr: 85,
  speechPerHourUsd: {
    sarvam: 30 / 85,
    groq: 0.04,
  },
  textPerMillionTokensUsd: {
    gemini: { input: 0.3, output: 2.5 },
    groq: { input: 0.8, output: 4.0 },
  },
} as const;

export const DEFAULT_EVAL_ROUTES: readonly EvalRouteSpec[] = [
  {
    id: "sarvam-gemini",
    label: "Route A (Sarvam STT + Gemini 3.5 Flash-Lite)",
    preference: "sarvam",
    speechProviderId: "sarvam",
    textProviderId: "gemini",
  },
  {
    id: "sarvam-groq",
    label: "Route A/B Hybrid (Sarvam STT + Groq Qwen)",
    preference: "sarvam",
    speechProviderId: "sarvam",
    textProviderId: "groq",
  },
  {
    id: "groq-only",
    label: "Route B (Groq Whisper + Groq Qwen)",
    preference: "global",
    speechProviderId: "groq",
    textProviderId: "groq",
  },
];

export const DEFAULT_EVAL_CASES: readonly EvalSampleCase[] = [
  {
    id: "hindi-to-english",
    label: "1. Hindi -> English (Professional)",
    audioFile: "hindi-to-english.wav",
    fallbackTranscript: "kal subah das baje team ke sath design review rakh lete hain",
    expectedOutput: "Let's schedule the design review with the team tomorrow morning at 10 AM.",
    outputLanguage: "en",
    outputScript: "native",
    writingStyle: "professional",
    correctionLevel: "light",
    spokenLanguageNote: "Hindi speech -> clean English",
  },
  {
    id: "english-to-english",
    label: "2. English -> English (Filler removal)",
    audioFile: "english-to-english.wav",
    fallbackTranscript: "um hey can you please send the updated pitch deck before five today",
    expectedOutput: "Hey, can you please send the updated pitch deck before 5 PM today?",
    outputLanguage: "en",
    outputScript: "native",
    writingStyle: "casual",
    correctionLevel: "light",
    spokenLanguageNote: "English speech -> clean English",
  },
  {
    id: "tamil-to-hinglish",
    label: "3. Tamil -> Hinglish (Roman Hindi)",
    audioFile: "tamil-to-hinglish.wav",
    fallbackTranscript: "naalai kaalai office ku seekiram varen traffic adhigama irukum",
    expectedOutput: "Main kal subah office jaldi aaunga, traffic zyada hoga.",
    outputLanguage: "hi",
    outputScript: "roman",
    writingStyle: "casual",
    correctionLevel: "light",
    spokenLanguageNote: "Tamil speech -> Roman Hinglish",
  },
  {
    id: "marathi-to-english",
    label: "4. Marathi -> English (Formal)",
    audioFile: "marathi-to-english.wav",
    fallbackTranscript: "aaj sandhyakali client sobat call aahe tar report pathva",
    expectedOutput: "We have a call with the client this evening, so please send the report.",
    outputLanguage: "en",
    outputScript: "native",
    writingStyle: "formal",
    correctionLevel: "light",
    spokenLanguageNote: "Marathi speech -> formal English",
  },
  {
    id: "hinglish-cleanup",
    label: "5. Hinglish -> Hinglish (Light cleanup)",
    audioFile: "hinglish-cleanup.wav",
    fallbackTranscript: "bhai matlab deployment ho gaya hai ab production check kar lo",
    expectedOutput: "Bhai, deployment ho gaya hai, ab production check kar lo.",
    outputLanguage: "hi",
    outputScript: "roman",
    writingStyle: "casual",
    correctionLevel: "light",
    spokenLanguageNote: "Hinglish -> Hinglish cleanup",
  },
];

/**
 * Reads standard PCM WAV header metadata safely without external decoders.
 */
export function parseWavMetadata(wavBytes: Uint8Array): {
  valid: boolean;
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  durationMs: number;
} {
  if (wavBytes.byteLength < 44) {
    return { valid: false, sampleRate: 0, channels: 0, bitsPerSample: 0, durationMs: 0 };
  }

  const view = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);
  const riff = readAscii4(wavBytes, 0);
  const wave = readAscii4(wavBytes, 8);
  if (riff !== "RIFF" || wave !== "WAVE") {
    return { valid: false, sampleRate: 0, channels: 0, bitsPerSample: 0, durationMs: 0 };
  }

  const channels = view.getUint16(22, true);
  const sampleRate = view.getUint32(24, true);
  const byteRate = view.getUint32(28, true);
  const bitsPerSample = view.getUint16(34, true);
  const dataBytes = Math.max(0, wavBytes.byteLength - 44);
  const durationMs = byteRate > 0 ? Math.round((dataBytes / byteRate) * 1000) : 0;

  return {
    valid: sampleRate > 0 && channels > 0,
    sampleRate,
    channels,
    bitsPerSample,
    durationMs,
  };
}

function readAscii4(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(
    bytes[offset] ?? 0,
    bytes[offset + 1] ?? 0,
    bytes[offset + 2] ?? 0,
    bytes[offset + 3] ?? 0
  );
}

/**
 * Scores similarity between an expected reference phrase and actual provider output
 * using case-insensitive word-level Levenshtein distance (WER).
 */
export function calculateWordAccuracy(
  expectedText: string,
  actualText: string
): EvalAccuracyResult {
  const refTokens = tokenizeWords(expectedText).map((w) => w.toLowerCase());
  const hypTokens = tokenizeWords(actualText).map((w) => w.toLowerCase());

  if (refTokens.length === 0) {
    return {
      similarityPct: hypTokens.length === 0 ? 100 : 0,
      wordErrorRate: hypTokens.length === 0 ? 0 : 1,
      exactMatch: expectedText.trim() === actualText.trim(),
      referenceWords: 0,
      edits: hypTokens.length,
    };
  }

  const m = refTokens.length;
  const n = hypTokens.length;
  const cols = n + 1;
  const dp = new Uint32Array((m + 1) * cols);
  const get = (r: number, c: number): number => dp[r * cols + c] ?? 0;
  const set = (r: number, c: number, val: number): void => {
    dp[r * cols + c] = val;
  };

  for (let i = 1; i <= m; i += 1) set(i, 0, i);
  for (let j = 1; j <= n; j += 1) set(0, j, j);

  for (let i = 1; i <= m; i += 1) {
    const rw = refTokens[i - 1] ?? "";
    for (let j = 1; j <= n; j += 1) {
      const hw = hypTokens[j - 1] ?? "";
      if (rw === hw) {
        set(i, j, get(i - 1, j - 1));
      } else {
        set(i, j, 1 + Math.min(get(i - 1, j - 1), get(i - 1, j), get(i, j - 1)));
      }
    }
  }

  const edits = get(m, n);
  const wer = edits / m;
  const similarityPct = Math.max(0, Math.min(100, Math.round((1 - wer) * 100)));

  return {
    similarityPct,
    wordErrorRate: Number(wer.toFixed(3)),
    exactMatch: refTokens.join(" ") === hypTokens.join(" "),
    referenceWords: m,
    edits,
  };
}

/**
 * Estimates per-utterance cost using published provider pricing constants.
 * Token counts are approximated at ~4 chars/token when not returned by REST endpoints.
 */
export function estimateRouteCostUsd(params: {
  speechProviderId: "sarvam" | "groq" | "none";
  speechDurationMs: number;
  transformProviderId?: "gemini" | "groq";
  inputChars?: number;
  outputChars?: number;
}): EvalCostEstimate {
  const hours = Math.max(0, params.speechDurationMs) / 3_600_000;
  const speechRate =
    params.speechProviderId === "sarvam"
      ? PROVIDER_REFERENCE_RATES.speechPerHourUsd.sarvam
      : params.speechProviderId === "groq"
        ? PROVIDER_REFERENCE_RATES.speechPerHourUsd.groq
        : 0;
  const speechUsd = hours * speechRate;

  let transformUsd = 0;
  if (params.transformProviderId) {
    const rates = PROVIDER_REFERENCE_RATES.textPerMillionTokensUsd[params.transformProviderId];
    const inTokens = (params.inputChars ?? 0) / 4;
    const outTokens = (params.outputChars ?? 0) / 4;
    transformUsd =
      (inTokens / 1_000_000) * rates.input + (outTokens / 1_000_000) * rates.output;
  }

  const totalUsd = speechUsd + transformUsd;
  return {
    speechUsd: Number(speechUsd.toFixed(6)),
    transformUsd: Number(transformUsd.toFixed(6)),
    totalUsd: Number(totalUsd.toFixed(6)),
    totalInr: Number((totalUsd * PROVIDER_REFERENCE_RATES.usdToInr).toFixed(4)),
  };
}

/**
 * Formats an aggregated Markdown benchmark report ranking evaluated routes by accuracy and latency.
 */
export function formatEvalSummaryMarkdown(outcomes: readonly EvalCaseOutcome[]): string {
  const byRoute = new Map<string, EvalCaseOutcome[]>();
  for (const item of outcomes) {
    const list = byRoute.get(item.routeId) ?? [];
    list.push(item);
    byRoute.set(item.routeId, list);
  }

  const lines: string[] = [
    "# Flow Provider Evaluation Report",
    "",
    "| Route | Runs OK | Avg Accuracy | Avg Total Latency | Est. Cost / 100 Clips |",
    "| --- | ---: | ---: | ---: | ---: |",
  ];

  const summaries: Array<{
    routeLabel: string;
    okCount: number;
    avgAcc: number;
    avgMs: number;
  }> = [];

  for (const [, items] of byRoute) {
    const routeLabel = items[0]?.routeLabel ?? "Unknown Route";
    const okItems = items.filter((item) => item.ok);
    const okCount = okItems.length;
    const avgAcc =
      okCount > 0
        ? Math.round(
            okItems.reduce((sum, item) => sum + item.accuracy.similarityPct, 0) / okCount
          )
        : 0;
    const avgMs =
      okCount > 0
        ? Math.round(okItems.reduce((sum, item) => sum + item.totalMs, 0) / okCount)
        : 0;
    const costPer100Usd =
      okCount > 0
        ? (okItems.reduce((sum, item) => sum + item.estimatedCost.totalUsd, 0) / okCount) * 100
        : 0;
    const costPer100Inr = costPer100Usd * PROVIDER_REFERENCE_RATES.usdToInr;

    summaries.push({ routeLabel, okCount, avgAcc, avgMs });
    lines.push(
      `| ${routeLabel} | ${okCount}/${items.length} | ${avgAcc}% | ${avgMs} ms | $${costPer100Usd.toFixed(4)} (~Rs.${costPer100Inr.toFixed(2)}) |`
    );
  }

  const ranked = [...summaries]
    .filter((s) => s.okCount > 0)
    .sort((a, b) => b.avgAcc - a.avgAcc || a.avgMs - b.avgMs);

  if (ranked[0]) {
    lines.push("");
    lines.push(
      `**Best overall candidate in this run:** ${ranked[0].routeLabel} (${ranked[0].avgAcc}% similarity, ${ranked[0].avgMs} ms avg).`
    );
  }

  return lines.join("\n");
}
