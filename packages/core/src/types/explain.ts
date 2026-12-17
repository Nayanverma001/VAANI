/**
 * Explanation simplicity / language style levels supported by Vaani Samjhao mode.
 */
export type ExplainLevel = "hinglish" | "hindi" | "simple-english" | "eli5";

export const VALID_EXPLAIN_LEVELS: readonly ExplainLevel[] = [
  "hinglish",
  "hindi",
  "simple-english",
  "eli5",
];

/**
 * Maximum number of selected characters forwarded to Samjhao to keep latency and cost predictable.
 */
export const MAX_SAMJHAO_TEXT_CHARS = 6000;

/**
 * Maximum follow-up conversation turns retained per Samjhao session.
 */
export const MAX_SAMJHAO_FOLLOWUP_TURNS = 3;

export interface ExplainTurn {
  question?: string;
  answer: string;
}

export interface ExplainRequest {
  /** Untrusted selected text captured from the user's app. */
  text: string;
  /** Desired explanation style level. */
  level: ExplainLevel;
  /** Resolved BCP-47 language code or "follow" when aligned with dictation settings. */
  outputLanguage?: string;
  /** Optional voice follow-up question in the active Samjhao card. */
  followUp?: string;
  /** Up to last 3 explanation turns used as conversational context for follow-ups. */
  history?: readonly ExplainTurn[];
  /** Per-provider request timeout in milliseconds. */
  timeoutMs?: number;
  /** Optional cancellation signal when the user closes the card or starts a new selection. */
  signal?: AbortSignal;
}

export interface ExplainChunk {
  /** Incremental clean text delta emitted during streaming. */
  delta: string;
  /** Clean text accumulated so far for the active explanation attempt. */
  accumulated: string;
  /** True once the explanation stream has finished cleanly. */
  done: boolean;
  providerId?: string;
  model?: string;
  cached?: boolean;
}

export interface ExplainProviderResult {
  text: string;
  providerId: string;
  providerName: string;
  model: string;
  latencyMs: number;
}

export interface ExplainResult extends ExplainProviderResult {
  cached: boolean;
  usedFallback: boolean;
  fallbackNotice?: string;
}

/**
 * Streaming-capable LLM provider contract used by Samjhao explain service.
 */
export interface ExplainProvider {
  readonly id: string;
  readonly displayName: string;
  explainStream(
    request: ExplainRequest,
    onDelta: (delta: string, accumulated: string) => void
  ): Promise<ExplainProviderResult>;
}
