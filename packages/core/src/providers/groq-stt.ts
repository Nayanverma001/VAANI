import {
  ProviderError,
  normalizeFetchFailure,
  normalizeHttpError,
  type SpeechProvider,
  type SpeechTranscribeRequest,
  type SpeechTranscribeResult,
} from "./types.js";

export const GROQ_STT_ENDPOINT = "https://api.groq.com/openai/v1/audio/transcriptions";
export const GROQ_STT_MODEL = "whisper-large-v3-turbo";

export interface GroqSpeechProviderOptions {
  apiKey: string;
  endpoint?: string;
  model?: string;
  fetchFn?: typeof fetch;
}

interface GroqTranscriptionResponse {
  text?: string;
  language?: string;
}

/**
 * Route B global speech provider using Groq's fast Whisper Large v3 Turbo endpoint.
 */
export class GroqSpeechProvider implements SpeechProvider {
  readonly id = "groq";
  readonly displayName = "Groq Whisper";

  private readonly apiKey: string;
  private readonly endpoint: string;
  private readonly model: string;
  private readonly fetchFn: typeof fetch;

  constructor(options: GroqSpeechProviderOptions) {
    this.apiKey = options.apiKey.trim();
    this.endpoint = options.endpoint ?? GROQ_STT_ENDPOINT;
    this.model = options.model ?? GROQ_STT_MODEL;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  async transcribe(request: SpeechTranscribeRequest): Promise<SpeechTranscribeResult> {
    if (!this.apiKey) {
      throw new ProviderError({
        message: "Missing Groq API key",
        code: "missing_key",
        providerId: this.id,
        retryable: true,
        userMessage: "Add your Groq API key in Settings to use the global fallback.",
      });
    }

    const form = new FormData();
    const audioBlob = new Blob([new Uint8Array(request.audioWav)], { type: "audio/wav" });
    form.append("file", audioBlob, "dictation.wav");
    form.append("model", this.model);
    form.append("response_format", "verbose_json");

    if (request.languageHint) {
      // Groq Whisper expects ISO-639-1 base language codes (e.g. "en", "hi")
      const isoBase = request.languageHint.split("-")[0]?.trim().toLowerCase();
      if (isoBase) {
        form.append("language", isoBase);
      }
    }

    if (request.keyterms && request.keyterms.length > 0) {
      form.append("prompt", request.keyterms.slice(0, 50).join(", "));
    }

    const controller = new AbortController();
    const timeoutMs = request.timeoutMs ?? 15_000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = Date.now();

    try {
      const response = await this.fetchFn(this.endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: form,
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await safeReadText(response);
        throw normalizeHttpError(this.id, this.displayName, response.status, errorText);
      }

      const data = (await response.json()) as GroqTranscriptionResponse;
      if (typeof data.text !== "string") {
        throw new ProviderError({
          message: "Groq API response missing text string",
          code: "invalid_response",
          providerId: this.id,
          retryable: true,
          userMessage: "Groq returned an unexpected response.",
        });
      }

      return {
        text: data.text.trim(),
        detectedLanguage: data.language,
        providerId: this.id,
        providerName: this.displayName,
        model: this.model,
        latencyMs: Date.now() - startedAt,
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
