import {
  GeminiTextProvider,
  GroqSpeechProvider,
  GroqTextProvider,
  ProviderError,
  SarvamSpeechProvider,
  runDictationPipeline,
  type SpeechProvider,
  type TextTransformProvider,
} from "@flow/core";
import type { DictateAudioPayload, DictateIpcResult } from "../shared/ipc.js";
import type { FlowDatabase } from "./db.js";
import type { EncryptedSecretStore } from "./secret-store.js";

/**
 * Runs the complete STT -> Cleanup/Translation -> Dictionary pipeline in the Main process
 * so decrypted API keys never cross into the Renderer UI.
 */
export async function runDesktopDictation(
  db: FlowDatabase,
  secrets: EncryptedSecretStore,
  payload: DictateAudioPayload
): Promise<DictateIpcResult> {
  const settings = db.getSettings();
  const dictionary = db.listDictionary();

  const speechProviders: SpeechProvider[] = [];
  const sarvamKey = secrets.getDecryptedKey("sarvam");
  if (sarvamKey) {
    speechProviders.push(new SarvamSpeechProvider({ apiKey: sarvamKey }));
  }
  const groqKey = secrets.getDecryptedKey("groq");
  if (groqKey) {
    speechProviders.push(new GroqSpeechProvider({ apiKey: groqKey }));
  }

  const textProviders: TextTransformProvider[] = [];
  const geminiKey = secrets.getDecryptedKey("gemini");
  if (geminiKey) {
    textProviders.push(new GeminiTextProvider({ apiKey: geminiKey }));
  }
  if (groqKey) {
    textProviders.push(new GroqTextProvider({ apiKey: groqKey }));
  }

  const wavBytes =
    payload.wavBytes instanceof Uint8Array
      ? payload.wavBytes
      : new Uint8Array(payload.wavBytes);

  try {
    const output = await runDictationPipeline({
      audioWav: wavBytes,
      durationMs: payload.durationMs,
      settings,
      dictionary,
      speechProviders,
      textProviders,
      speechModeOverride: payload.speechModeOverride,
    });

    return {
      ok: true,
      output,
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
      errorMessage:
        "Something went wrong while processing your speech. Keep your clip and click Retry.",
      retryable: true,
    };
  }
}
