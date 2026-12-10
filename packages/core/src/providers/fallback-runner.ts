import { ProviderError } from "./types.js";

export interface ProviderAttempt {
  providerId: string;
  providerName: string;
  ok: boolean;
  errorMessage?: string;
}

export interface NamedProvider {
  readonly id: string;
  readonly displayName: string;
}

export interface FallbackRunOutput<TResult> {
  result: TResult;
  usedFallback: boolean;
  fallbackNotice?: string;
  attempts: ProviderAttempt[];
}

/**
 * Shared failover runner used by both speech-to-text and text-transform pipelines.
 * Tries providers in order and automatically moves to the next on retryable failure.
 */
export async function runWithProviderFallback<
  TProvider extends NamedProvider,
  TResult,
>(options: {
  orderedProviders: readonly TProvider[];
  execute: (provider: TProvider) => Promise<TResult>;
  missingKeyMessage: string;
  allFailedMessage: string;
  fallbackLabel: (firstName: string, reason: string, backupName: string) => string;
}): Promise<FallbackRunOutput<TResult>> {
  const { orderedProviders, execute, missingKeyMessage, allFailedMessage, fallbackLabel } =
    options;

  if (orderedProviders.length === 0) {
    throw new ProviderError({
      message: "No configured providers available",
      code: "missing_key",
      providerId: "none",
      retryable: false,
      userMessage: missingKeyMessage,
    });
  }

  const attempts: ProviderAttempt[] = [];
  let lastError: ProviderError | undefined;
  let firstFailureReason: string | undefined;

  for (let index = 0; index < orderedProviders.length; index++) {
    const provider = orderedProviders[index]!;
    try {
      const result = await execute(provider);
      attempts.push({
        providerId: provider.id,
        providerName: provider.displayName,
        ok: true,
      });

      const usedFallback = index > 0;
      const firstAttempt = attempts[0];
      const fallbackNotice =
        usedFallback && firstAttempt
          ? fallbackLabel(
              firstAttempt.providerName,
              firstFailureReason ?? "error",
              provider.displayName
            )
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
              userMessage: `${provider.displayName} failed to complete the request.`,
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
      message: "All providers failed",
      code: "provider_error",
      providerId: "none",
      retryable: true,
      userMessage: allFailedMessage,
    })
  );
}
