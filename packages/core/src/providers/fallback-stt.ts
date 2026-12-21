import type { ProviderPreference } from "../types/settings.js";
import {
  runWithProviderFallback,
  type FallbackRunOutput,
  type ProviderAttempt,
} from "./fallback-runner.js";
import type {
  SpeechProvider,
  SpeechTranscribeRequest,
  SpeechTranscribeResult,
} from "./types.js";

export type { ProviderAttempt };
export type FallbackTranscribeOutput = FallbackRunOutput<SpeechTranscribeResult>;

/**
 * Orders configured speech providers according to the user's routing preference.
 * "auto" and "sarvam" prioritize Sarvam AI (India-first) with Groq as global backup.
 * "global" prioritizes Groq first with Sarvam AI as backup.
 */
export function orderSpeechProviders(
  providers: readonly SpeechProvider[],
  preference: ProviderPreference
): SpeechProvider[] {
  const local = providers.filter((p) => p.id === "local-whisper");
  const sarvam = providers.filter((p) => p.id === "sarvam");
  const global = providers.filter((p) => p.id !== "sarvam" && p.id !== "local-whisper");

  if (preference === "local") {
    return [...local, ...sarvam, ...global];
  }

  if (preference === "global") {
    return [...global, ...sarvam, ...local];
  }

  return [...sarvam, ...global, ...local];
}

/**
 * Tries configured speech providers in priority order and silently fails over
 * if the primary provider errors, times out, or exceeds its limits.
 */
export async function transcribeWithFallback(
  providers: readonly SpeechProvider[],
  request: SpeechTranscribeRequest,
  preference: ProviderPreference = "auto"
): Promise<FallbackTranscribeOutput> {
  const orderedProviders = orderSpeechProviders(providers, preference);
  return runWithProviderFallback({
    orderedProviders,
    execute: (provider) => provider.transcribe(request),
    missingKeyMessage:
      "Add a Sarvam AI or Groq API key in Settings (or .env) before transcribing.",
    allFailedMessage:
      "Could not reach any speech provider. Keep your recording and click Retry.",
    fallbackLabel: (firstName, reason, backupName) =>
      `${firstName} was unavailable (${reason}) — switched to ${backupName}.`,
  });
}
