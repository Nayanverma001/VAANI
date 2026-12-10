import {
  GroqSpeechProvider,
  ProviderError,
  SarvamSpeechProvider,
  transcribeWithFallback,
  type AppSettings,
  type SpeechProvider,
} from "@flow/core";
import type { TranscribeAudioPayload, TranscribeIpcResult } from "../shared/ipc.js";
import type { EncryptedSecretStore } from "./secret-store.js";

/**
 * Runs speech-to-text inside the Main process so decrypted API keys never touch the Renderer UI.
 */
export async function transcribeAudioClip(
  secrets: EncryptedSecretStore,
  settings: Pick<AppSettings, "providerPreference">,
  payload: TranscribeAudioPayload
): Promise<TranscribeIpcResult> {
  const providers: SpeechProvider[] = [];

  const sarvamKey = secrets.getDecryptedKey("sarvam");
  if (sarvamKey) {
    providers.push(new SarvamSpeechProvider({ apiKey: sarvamKey }));
  }

  const groqKey = secrets.getDecryptedKey("groq");
  if (groqKey) {
    providers.push(new GroqSpeechProvider({ apiKey: groqKey }));
  }

  const wavBytes =
    payload.wavBytes instanceof Uint8Array
      ? payload.wavBytes
      : new Uint8Array(payload.wavBytes);

  try {
    const output = await transcribeWithFallback(
      providers,
      {
        audioWav: wavBytes,
        durationMs: payload.durationMs,
        mode: payload.mode,
      },
      settings.providerPreference
    );

    return {
      ok: true,
      result: output.result,
      usedFallback: output.usedFallback,
      fallbackNotice: output.fallbackNotice,
      attempts: output.attempts,
    };
  } catch (error) {
    if (error instanceof ProviderError) {
      return {
        ok: false,
        errorMessage: error.userMessage,
        retryable: error.retryable,
        code: error.code,
      };
    }

    return {
      ok: false,
      errorMessage: "Something went wrong while transcribing. Keep your recording and try again.",
      retryable: true,
    };
  }
}
