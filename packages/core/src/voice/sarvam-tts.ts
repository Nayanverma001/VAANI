import { findLanguageByCode } from "../languages/supported.js";
import { normalizeMeetingLangCode } from "../prompts/interpret-prompt.js";
import {
  ProviderError,
  normalizeFetchFailure,
  normalizeHttpError,
} from "../providers/types.js";
import {
  NEUTRAL_V3_SPEAKERS,
  type TtsProvider,
  type TtsSynthesizeRequest,
  type TtsSynthesizeResult,
} from "./tts-types.js";

const SARVAM_TTS_ENDPOINT = "https://api.sarvam.ai/text-to-speech";
const SARVAM_CLONE_STREAM_ENDPOINT = "https://api.sarvam.ai/voices/clone/stream";
const MAX_TTS_CHARS = 2400;

export function resolveSarvamTtsLanguageCode(targetLanguage: string): string | undefined {
  const normalized = normalizeMeetingLangCode(targetLanguage);
  return findLanguageByCode(normalized)?.sarvamCode;
}

function decodeBase64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export interface SarvamTtsOptions {
  apiKey: string;
  endpoint?: string;
  cloneEndpoint?: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

/**
 * Sarvam Bulbul TTS provider (`bulbul:v4-flash` default with `bulbul:v3` fallback)
 * and stateless inline `voices/clone/stream` synthesis for session-only voice cloning.
 */
export class SarvamTtsProvider implements TtsProvider {
  readonly id = "sarvam-tts";
  readonly displayName = "Sarvam Bulbul";

  private readonly apiKey: string;
  private readonly endpoint: string;
  private readonly cloneEndpoint: string;
  private readonly fetchFn: typeof fetch;
  private readonly defaultTimeoutMs: number;

  constructor(options: SarvamTtsOptions) {
    this.apiKey = options.apiKey.trim();
    this.endpoint = options.endpoint ?? SARVAM_TTS_ENDPOINT;
    this.cloneEndpoint = options.cloneEndpoint ?? SARVAM_CLONE_STREAM_ENDPOINT;
    this.fetchFn = options.fetchFn ?? fetch;
    this.defaultTimeoutMs = options.timeoutMs ?? 12_000;
  }

  supportsLanguage(targetLanguage: string): boolean {
    return Boolean(resolveSarvamTtsLanguageCode(targetLanguage));
  }

  async synthesize(request: TtsSynthesizeRequest): Promise<TtsSynthesizeResult> {
    if (!this.apiKey) {
      throw new ProviderError({
        message: "Sarvam API key is missing for TTS",
        code: "missing_key",
        providerId: this.id,
        retryable: false,
        userMessage: "Add a Sarvam API key in Settings for voice synthesis.",
      });
    }

    const langCode = resolveSarvamTtsLanguageCode(request.targetLanguage);
    if (!langCode) {
      throw new ProviderError({
        message: `Sarvam TTS does not support language: ${request.targetLanguage}`,
        code: "provider_error",
        providerId: this.id,
        retryable: false,
        userMessage: `Voice output is not available for ${request.targetLanguage} yet — captions stay active.`,
      });
    }

    const text = request.text.trim().slice(0, MAX_TTS_CHARS);
    if (!text) {
      throw new ProviderError({
        message: "Cannot synthesize empty text",
        code: "invalid_response",
        providerId: this.id,
        retryable: false,
        userMessage: "No text available for voice synthesis.",
      });
    }

    const primaryModel =
      request.voiceProfile.kind === "neutral"
        ? (request.voiceProfile.model ?? "bulbul:v4-flash")
        : "bulbul:v4-flash";
    const primarySpeaker =
      request.voiceProfile.kind === "neutral"
        ? request.voiceProfile.speakerName
        : request.voiceProfile.speakerNameFallback;
    const v3Speaker =
      request.voiceProfile.v3FallbackSpeaker ?? NEUTRAL_V3_SPEAKERS[0]!;

    const startedAt = Date.now();
    let fallbackNotice: string | undefined;

    if (
      request.voiceProfile.kind === "cloned" &&
      request.voiceProfile.refAudioWav.byteLength > 44
    ) {
      try {
        const clonedBytes = await this.callCloneStream({
          text,
          langCode,
          refAudioWav: request.voiceProfile.refAudioWav,
          timeoutMs: request.timeoutMs ?? this.defaultTimeoutMs,
        });
        return {
          audioBytes: clonedBytes,
          mimeType: "audio/wav",
          latencyMs: Date.now() - startedAt,
          usedClonedVoice: true,
          providerId: this.id,
          model: "sarvam-clone-stream",
        };
      } catch {
        // Fallback smoothly to neutral persona if inline cloning fails or entitlement absent
        fallbackNotice =
          "Temporary voice clone unavailable — continuing with neutral voice.";
      }
    }

    try {
      const audioBytes = await this.callStandardTts({
        text,
        langCode,
        model: primaryModel,
        speaker: primarySpeaker,
        pace: request.pace ?? 1.0,
        timeoutMs: request.timeoutMs ?? this.defaultTimeoutMs,
      });
      return {
        audioBytes,
        mimeType: "audio/wav",
        latencyMs: Date.now() - startedAt,
        usedClonedVoice: false,
        providerId: this.id,
        model: primaryModel,
        ...(fallbackNotice ? { fallbackNotice } : {}),
      };
    } catch (err) {
      // Automatically retry with bulbul:v3 flat speakers if v4-flash rejects speaker/language combo
      if (
        err instanceof ProviderError &&
        err.statusCode === 400 &&
        primaryModel === "bulbul:v4-flash"
      ) {
        const audioBytes = await this.callStandardTts({
          text,
          langCode,
          model: "bulbul:v3",
          speaker: v3Speaker,
          pace: request.pace ?? 1.0,
          timeoutMs: request.timeoutMs ?? this.defaultTimeoutMs,
        });
        return {
          audioBytes,
          mimeType: "audio/wav",
          latencyMs: Date.now() - startedAt,
          usedClonedVoice: false,
          providerId: this.id,
          model: "bulbul:v3",
          ...(fallbackNotice ? { fallbackNotice } : {}),
        };
      }
      throw err;
    }
  }

  private async callCloneStream(params: {
    text: string;
    langCode: string;
    refAudioWav: Uint8Array;
    timeoutMs: number;
  }): Promise<Uint8Array> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), params.timeoutMs);

    try {
      const wavCopy = new ArrayBuffer(params.refAudioWav.byteLength);
      new Uint8Array(wavCopy).set(params.refAudioWav);

      const form = new FormData();
      form.append("ref_audio", new Blob([wavCopy], { type: "audio/wav" }), "sample.wav");
      form.append("text", params.text);
      form.append("language_code", params.langCode);
      form.append("audio_codec", "wav");

      const response = await this.fetchFn(this.cloneEndpoint, {
        method: "POST",
        headers: {
          "api-subscription-key": this.apiKey,
        },
        body: form,
        signal: controller.signal,
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw normalizeHttpError(this.id, this.displayName, response.status, detail.slice(0, 180));
      }

      const buf = new Uint8Array(await response.arrayBuffer());
      if (buf.byteLength === 0) {
        throw new ProviderError({
          message: "Sarvam clone stream returned empty audio",
          code: "invalid_response",
          providerId: this.id,
          retryable: true,
          userMessage: "Cloned voice stream returned empty audio.",
        });
      }
      return buf;
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      throw normalizeFetchFailure(this.id, this.displayName, error);
    } finally {
      clearTimeout(timer);
    }
  }

  private async callStandardTts(params: {
    text: string;
    langCode: string;
    model: "bulbul:v4-flash" | "bulbul:v3";
    speaker: string;
    pace: number;
    timeoutMs: number;
  }): Promise<Uint8Array> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), params.timeoutMs);

    try {
      const response = await this.fetchFn(this.endpoint, {
        method: "POST",
        headers: {
          "api-subscription-key": this.apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: params.text,
          target_language_code: params.langCode,
          model: params.model,
          speaker: params.speaker,
          pace: Math.min(1.5, Math.max(0.7, params.pace)),
          speech_sample_rate: 24000,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw normalizeHttpError(this.id, this.displayName, response.status, detail.slice(0, 180));
      }

      const data = (await response.json()) as { audios?: unknown };
      if (!Array.isArray(data.audios) || typeof data.audios[0] !== "string" || !data.audios[0]) {
        throw new ProviderError({
          message: "Sarvam TTS response missing audios[0]",
          code: "invalid_response",
          providerId: this.id,
          retryable: true,
          userMessage: "Voice provider returned an empty audio clip.",
        });
      }

      return decodeBase64ToBytes(data.audios[0]);
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      throw normalizeFetchFailure(this.id, this.displayName, error);
    } finally {
      clearTimeout(timer);
    }
  }
}
