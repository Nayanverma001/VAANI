/**
 * Speech recognition output modes supported by providers like Sarvam Saaras v4.
 */
export type SpeechMode = "transcribe" | "translate" | "translit" | "codemix" | "verbatim";

export type ProviderFailureCode =
  | "missing_key"
  | "unauthorized"
  | "rate_limited"
  | "network"
  | "timeout"
  | "audio_too_long"
  | "provider_error"
  | "invalid_response";

/**
 * Structured error thrown by speech/text providers with a safe user-facing message.
 */
export class ProviderError extends Error {
  readonly code: ProviderFailureCode;
  readonly providerId: string;
  readonly retryable: boolean;
  readonly userMessage: string;
  readonly statusCode?: number;

  constructor(params: {
    message: string;
    code: ProviderFailureCode;
    providerId: string;
    retryable: boolean;
    userMessage: string;
    statusCode?: number;
  }) {
    super(params.message);
    this.name = "ProviderError";
    this.code = params.code;
    this.providerId = params.providerId;
    this.retryable = params.retryable;
    this.userMessage = params.userMessage;
    this.statusCode = params.statusCode;
  }
}

export interface SpeechTranscribeRequest {
  /** 16 kHz mono WAV bytes. */
  audioWav: Uint8Array;
  /** Audio duration in milliseconds, used for pre-flight provider limits. */
  durationMs?: number;
  /** Optional BCP-47 or short language hint (omit for auto-detection). */
  languageHint?: string;
  /** Optional recognition mode (supported natively by Sarvam Saaras). */
  mode?: SpeechMode;
  /** Optional custom vocabulary terms to bias recognition accuracy. */
  keyterms?: string[];
  /** Request timeout in milliseconds (default 15000). */
  timeoutMs?: number;
}

export interface SpeechTranscribeResult {
  text: string;
  detectedLanguage?: string;
  providerId: string;
  providerName: string;
  model: string;
  latencyMs: number;
  requestId?: string;
}

/**
 * Standard contract for any speech-to-text vendor (Sarvam, Groq, Deepgram, etc.).
 */
export interface SpeechProvider {
  readonly id: string;
  readonly displayName: string;
  transcribe(request: SpeechTranscribeRequest): Promise<SpeechTranscribeResult>;
}

/**
 * Maps network/abort/HTTP failures into a clear ProviderError without leaking secrets.
 */
export function normalizeHttpError(
  providerId: string,
  providerName: string,
  status: number,
  detail?: string
): ProviderError {
  if (status === 401 || status === 403) {
    return new ProviderError({
      message: `${providerId} authentication failed (${status})`,
      code: "unauthorized",
      providerId,
      retryable: true, // Fallback provider may still succeed with its own key
      statusCode: status,
      userMessage: `${providerName} rejected the API key. Check your key in Settings.`,
    });
  }

  if (status === 429) {
    return new ProviderError({
      message: `${providerId} rate limited (429)`,
      code: "rate_limited",
      providerId,
      retryable: true,
      statusCode: status,
      userMessage: `${providerName} is temporarily busy (rate limit). Trying backup or retry shortly.`,
    });
  }

  if (status >= 500) {
    return new ProviderError({
      message: `${providerId} server error (${status})`,
      code: "provider_error",
      providerId,
      retryable: true,
      statusCode: status,
      userMessage: `${providerName} is having a temporary server issue.`,
    });
  }

  return new ProviderError({
    message: `${providerId} request failed (${status})${detail ? `: ${detail}` : ""}`,
    code: "provider_error",
    providerId,
    retryable: true,
    statusCode: status,
    userMessage: `${providerName} could not transcribe this audio clip.`,
  });
}

export function normalizeFetchFailure(
  providerId: string,
  providerName: string,
  error: unknown
): ProviderError {
  if (error instanceof ProviderError) {
    return error;
  }

  if (error instanceof Error && error.name === "AbortError") {
    return new ProviderError({
      message: `${providerId} request timed out`,
      code: "timeout",
      providerId,
      retryable: true,
      userMessage: `${providerName} took too long to respond.`,
    });
  }

  return new ProviderError({
    message: error instanceof Error ? error.message : String(error),
    code: "network",
    providerId,
    retryable: true,
    userMessage: `Could not reach ${providerName}. Check your internet connection.`,
  });
}
