import type { ProviderPreference } from "../types/settings.js";
import {
  ProviderError,
  type SpeechProvider,
  type SpeechTranscribeRequest,
  type SpeechTranscribeResult,
} from "./types.js";

export interface ProviderAttempt {
  providerId: string;
  providerName: string;
  ok: boolean;
  errorMessage?: string;
}

export interface FallbackTranscribeOutput {
  result: SpeechTranscribeResult;
  usedFallback: boolean;
  fallbackNotice?: string;
  attempts: ProviderAttempt[];
}

/**
 * Orders configured speech providers according to the user's routing preference.
 * "auto" and "sarvam" prioritize Sarvam AI (India-first) with Groq as global backup.
 * "global" prioritizes Groq first with Sarvam AI as backup.
 */
export function orderSpeechProviders(
  providers: SpeechProvider[],
  preference: ProviderPreference
): SpeechProvider[] {
  const sarvam = providers.filter((p) => p.id === "sarvam");
  const global = providers.filter((p) => p.id !== "sarvam");

  if (preference === "global") {
    return [...global, ...sarvam];
  }

  return [...sarvam, ...global];
}

/**
 * Tries configured speech providers in priority order and silently fails over
 * if the primary provider errors, times out, or exceeds its limits.
 */
export async function transcribeWithFallback(
  providers: SpeechProvider[],
  request: SpeechTranscribeRequest,
  preference: ProviderPreference = "auto"
): Promise<FallbackTranscribeOutput> {
  const ordered = orderSpeechProviders(providers, preference);
  if (ordered.length === 0) {
    throw new ProviderError({
      message: "No configured speech providers available",
      code: "missing_key",
      providerId: "none",
      retryable: false,
      userMessage: "Add a Sarvam AI or Groq API key in Settings (or .env) before transcribing.",
    });
  }

  const attempts: ProviderAttempt[] = [];
  let lastError: ProviderError | undefined;
  let firstFailureReason: string | undefined;

  for (let index = 0; index < ordered.length; index++) {
    const provider = ordered[index]!;
    try {
      const result = await provider.transcribe(request);
      attempts.push({
        providerId: provider.id,
        providerName: provider.displayName,
        ok: true,
      });

      const usedFallback = index > 0;
      const firstAttempt = attempts[0];
      const fallbackNotice = usedFallback && firstAttempt
        ? `${firstAttempt.providerName} was unavailable (${firstFailureReason ?? "error"}) — switched to ${provider.displayName}.`
        : undefined;

      return {
        result,
        usedFallback,
        fallbackNotice,
        attempts,
      };
    } catch (error) {
      const normalized =
        error instanceof ProviderError
          ? error
          : new ProviderError({
              message: error instanceof Error ? error.message : String(error),
              code: "provider_error",
              providerId: provider.id,
              retryable: true,
              userMessage: `${provider.displayName} failed to transcribe this clip.`,
            });

      attempts.push({
        providerId: provider.id,
        providerName: provider.displayName,
        ok: false,
        errorMessage: normalized.userMessage,
      });

      if (index === 0) {
        firstFailureReason = normalized.userMessage;
      }
      lastError = normalized;

      if (!normalized.retryable) {
        throw normalized;
      }
    }
  }

  throw (
    lastError ??
    new ProviderError({
      message: "All speech providers failed",
      code: "provider_error",
      providerId: "none",
      retryable: true,
      userMessage: "Could not reach any speech provider. Keep your recording and click Retry.",
    })
  );
}
