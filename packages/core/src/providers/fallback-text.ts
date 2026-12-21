import type { ProviderPreference } from "../types/settings.js";
import {
  runWithProviderFallback,
  type FallbackRunOutput,
} from "./fallback-runner.js";
import type {
  TextTransformProvider,
  TextTransformRequest,
  TextTransformResult,
} from "./text-types.js";

export type FallbackTransformOutput = FallbackRunOutput<TextTransformResult>;

/**
 * Orders configured text transform providers.
 * "auto" / "sarvam" uses Gemini first (strong Indic & Hinglish nuance) with Groq backup;
 * "global" puts ultra-fast Groq first with Gemini backup.
 */
export function orderTextProviders(
  providers: readonly TextTransformProvider[],
  preference: ProviderPreference
): TextTransformProvider[] {
  const local = providers.filter((p) => p.id === "ollama");
  const gemini = providers.filter((p) => p.id === "gemini");
  const others = providers.filter((p) => p.id !== "gemini" && p.id !== "ollama");

  if (preference === "local") {
    return [...local, ...others, ...gemini];
  }

  if (preference === "global") {
    return [...others, ...gemini, ...local];
  }

  return [...gemini, ...others, ...local];
}

/**
 * Runs cleanup/translation across configured providers with automatic failover.
 */
export async function transformWithFallback(
  providers: readonly TextTransformProvider[],
  request: TextTransformRequest,
  preference: ProviderPreference = "auto"
): Promise<FallbackTransformOutput> {
  const orderedProviders = orderTextProviders(providers, preference);
  return runWithProviderFallback({
    orderedProviders,
    execute: (provider) => provider.transform(request),
    missingKeyMessage:
      "Add a Gemini or Groq API key in Settings (or .env) for cleanup and translation.",
    allFailedMessage:
      "Could not format the transcript. Keep your recording and click Retry.",
    fallbackLabel: (firstName, reason, backupName) =>
      `${firstName} cleanup was unavailable (${reason}) — switched to ${backupName}.`,
  });
}
