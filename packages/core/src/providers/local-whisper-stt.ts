import {
  ProviderError,
  normalizeFetchFailure,
  normalizeHttpError,
  type SpeechProvider,
  type SpeechTranscribeRequest,
  type SpeechTranscribeResult,
} from "./types.js";

export const DEFAULT_LOCAL_STT_URL = "http://127.0.0.1:8000/v1/audio/transcriptions";

export interface LocalWhisperSpeechProviderOptions {
  endpoint?: string;
  model?: string;
  fetchFn?: typeof fetch;
}

interface LocalWhisperResponse {
  text?: string;
  language?: string;
}

/**
 * Zero-API-key local speech-to-text provider compatible with:
 * - OpenAI-compatible local Whisper / faster-whisper servers (`/v1/audio/transcriptions`)
 * - whisper.cpp HTTP server (`/inference`)
 */
export class LocalWhisperSpeechProvider implements SpeechProvider {
  readonly id = "local-whisper";
  readonly displayName = "Local Whisper";

  private readonly endpoint: string;
  private readonly model: string;
  private readonly fetchFn: typeof fetch;

  constructor(options: LocalWhisperSpeechProviderOptions = {}) {
    this.endpoint = (options.endpoint?.trim() || DEFAULT_LOCAL_STT_URL).replace(/\/+$/, "");
    this.model = options.model?.trim() || "whisper-1";
    this.fetchFn = options.fetchFn ?? fetch;
  }

  async transcribe(request: SpeechTranscribeRequest): Promise<SpeechTranscribeResult> {
    const isWhisperCpp = /\/inference$/i.test(this.endpoint);
    const form = new FormData();
    const audioBlob = new Blob([new Uint8Array(request.audioWav)], { type: "audio/wav" });
    form.append("file", audioBlob, "dictation.wav");

    if (isWhisperCpp) {
      form.append("response_format", "json");
      if (request.languageHint) {
        const base = request.languageHint.split("-")[0]?.trim().toLowerCase();
        if (base) form.append("language", base);
      }
    } else {
      form.append("model", this.model);
      form.append("response_format", "json");
      if (request.languageHint) {
        const base = request.languageHint.split("-")[0]?.trim().toLowerCase();
        if (base) form.append("language", base);
      }
    }

    const controller = new AbortController();
    const timeoutMs = request.timeoutMs ?? 20_000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = Date.now();

    try {
      const response = await this.fetchFn(this.endpoint, {
        method: "POST",
        body: form,
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => "");
        throw normalizeHttpError(
          this.id,
          this.displayName,
          response.status,
          errorText.slice(0, 180)
        );
      }

      const data = (await response.json()) as LocalWhisperResponse;
      if (typeof data.text !== "string") {
        throw new ProviderError({
          message: "Local Whisper response missing text field",
          code: "invalid_response",
          providerId: this.id,
          retryable: true,
          userMessage: "Local Whisper returned an unexpected response.",
        });
      }

      return {
        text: data.text.trim(),
        detectedLanguage: data.language,
        providerId: this.id,
        providerName: this.displayName,
        model: isWhisperCpp ? "whisper.cpp" : this.model,
        latencyMs: Date.now() - startedAt,
      };
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      throw normalizeFetchFailure(this.id, this.displayName, error);
    } finally {
      clearTimeout(timer);
    }
  }
}
