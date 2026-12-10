import {
  ProviderError,
  normalizeFetchFailure,
  normalizeHttpError,
  type SpeechProvider,
  type SpeechTranscribeRequest,
  type SpeechTranscribeResult,
} from "./types.js";

export const SARVAM_STT_ENDPOINT = "https://api.sarvam.ai/speech-to-text";
export const SARVAM_STT_MODEL = "saaras:v4";
export const SARVAM_REST_MAX_DURATION_MS = 30_000;

export interface SarvamSpeechProviderOptions {
  apiKey: string;
  endpoint?: string;
  model?: string;
  fetchFn?: typeof fetch;
}

interface SarvamSttResponse {
  request_id?: string;
  transcript?: string;
  language_code?: string;
}

/**
 * Route A speech provider using Sarvam AI Saaras v4.
 * Optimized for Indian languages, Indian English, and Hinglish code-mixed speech.
 */
export class SarvamSpeechProvider implements SpeechProvider {
  readonly id = "sarvam";
  readonly displayName = "Sarvam AI";

  private readonly apiKey: string;
  private readonly endpoint: string;
  private readonly model: string;
  private readonly fetchFn: typeof fetch;

  constructor(options: SarvamSpeechProviderOptions) {
    this.apiKey = options.apiKey.trim();
    this.endpoint = options.endpoint ?? SARVAM_STT_ENDPOINT;
    this.model = options.model ?? SARVAM_STT_MODEL;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  async transcribe(request: SpeechTranscribeRequest): Promise<SpeechTranscribeResult> {
    if (!this.apiKey) {
      throw new ProviderError({
        message: "Missing Sarvam AI API key",
        code: "missing_key",
        providerId: this.id,
        retryable: true,
        userMessage: "Add your Sarvam AI key in Settings to use Route A.",
      });
    }

    if (request.durationMs && request.durationMs > SARVAM_REST_MAX_DURATION_MS) {
      throw new ProviderError({
        message: `Audio duration ${request.durationMs}ms exceeds Sarvam REST 30s limit`,
        code: "audio_too_long",
        providerId: this.id,
        retryable: true,
        userMessage: "Clip is longer than 30 seconds for Sarvam REST; trying backup provider.",
      });
    }

    const form = new FormData();
    const audioBlob = new Blob([new Uint8Array(request.audioWav)], { type: "audio/wav" });
    form.append("file", audioBlob, "dictation.wav");
    form.append("model", this.model);
    form.append("mode", request.mode ?? "transcribe");

    if (request.languageHint) {
      form.append("language_code", request.languageHint);
    }

    if (request.keyterms && request.keyterms.length > 0) {
      form.append("keyterms", JSON.stringify(request.keyterms.slice(0, 50)));
    }

    const controller = new AbortController();
    const timeoutMs = request.timeoutMs ?? 15_000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = Date.now();

    try {
      const response = await this.fetchFn(this.endpoint, {
        method: "POST",
        headers: {
          "api-subscription-key": this.apiKey,
        },
        body: form,
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await safeReadText(response);
        throw normalizeHttpError(this.id, this.displayName, response.status, errorText);
      }

      const data = (await response.json()) as SarvamSttResponse;
      if (typeof data.transcript !== "string") {
        throw new ProviderError({
          message: "Sarvam API response missing transcript string",
          code: "invalid_response",
          providerId: this.id,
          retryable: true,
          userMessage: "Sarvam AI returned an unexpected response.",
        });
      }

      return {
        text: data.transcript.trim(),
        detectedLanguage: data.language_code,
        providerId: this.id,
        providerName: this.displayName,
        model: this.model,
        latencyMs: Date.now() - startedAt,
        requestId: data.request_id,
      };
    } catch (error) {
      throw normalizeFetchFailure(this.id, this.displayName, error);
    } finally {
      clearTimeout(timer);
    }
  }
}

async function safeReadText(response: Response): Promise<string> {
  try {
    return (await response.text()).slice(0, 200);
  } catch {
    return "";
  }
}
