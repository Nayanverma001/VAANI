import {
  BRAND_NAME,
  GeminiTextProvider,
  GroqSpeechProvider,
  GroqTextProvider,
  ProviderError,
  SarvamSpeechProvider,
  SarvamTtsProvider,
  resolveEffectiveDictationConfig,
  runDictationPipeline,
  transcribeWithFallback,
  type ActiveWindowInfo,
  type DictationHistoryEntry,
  type SpeechProvider,
  type TextTransformProvider,
  type TtsProvider,
} from "@flow/core";
import type {
  DictateAudioPayload,
  DictateIpcResult,
  InsertionOutcome,
} from "../shared/ipc.js";
import type { FlowDatabase } from "./db.js";
import type { TextInserterService } from "./inserter-service.js";
import type { EncryptedSecretStore } from "./secret-store.js";

export function buildSpeechProviders(
  secrets: EncryptedSecretStore
): SpeechProvider[] {
  const providers: SpeechProvider[] = [];
  const sarvamKey = secrets.getDecryptedKey("sarvam");
  if (sarvamKey) {
    providers.push(new SarvamSpeechProvider({ apiKey: sarvamKey }));
  }
  const groqKey = secrets.getDecryptedKey("groq");
  if (groqKey) {
    providers.push(new GroqSpeechProvider({ apiKey: groqKey }));
  }
  return providers;
}

export function buildTextTransformProviders(
  secrets: EncryptedSecretStore
): TextTransformProvider[] {
  const providers: TextTransformProvider[] = [];
  const geminiKey = secrets.getDecryptedKey("gemini");
  if (geminiKey) {
    providers.push(new GeminiTextProvider({ apiKey: geminiKey }));
  }
  const groqKey = secrets.getDecryptedKey("groq");
  if (groqKey) {
    providers.push(new GroqTextProvider({ apiKey: groqKey }));
  }
  return providers;
}

export function buildTtsProviders(secrets: EncryptedSecretStore): TtsProvider[] {
  const providers: TtsProvider[] = [];
  const sarvamKey = secrets.getDecryptedKey("sarvam");
  if (sarvamKey) {
    providers.push(new SarvamTtsProvider({ apiKey: sarvamKey }));
  }
  return providers;
}

/**
 * Transcribes a spoken Samjhao follow-up question strictly in memory without saving to history.
 */
export async function transcribeFollowUpQuestion(
  db: FlowDatabase,
  secrets: EncryptedSecretStore,
  wavBytes: Uint8Array,
  durationMs: number
): Promise<string> {
  const settings = db.getSettings();
  const providers = buildSpeechProviders(secrets);
  const output = await transcribeWithFallback(
    providers,
    {
      audioWav: wavBytes,
      durationMs,
      mode: "codemix",
    },
    settings.providerPreference
  );
  return output.result.text.trim();
}

/**
 * Runs the complete STT -> Cleanup/Translation -> Dictionary -> Auto-Paste -> History pipeline
 * inside the Main process so decrypted API keys never touch the Renderer UI.
 */
export async function runDesktopDictation(
  db: FlowDatabase,
  secrets: EncryptedSecretStore,
  inserter: TextInserterService,
  payload: DictateAudioPayload,
  activeWindow?: ActiveWindowInfo
): Promise<DictateIpcResult> {
  const baseSettings = db.getSettings();
  const dictionary = db.listDictionary();
  const customStyles = db.listCustomStyles();
  const appRules = db.listAppRules();

  // Only apply per-app rules when dictating/pasting outside Flow's own test panel
  const resolved = resolveEffectiveDictationConfig(baseSettings, {
    activeWindow: payload.autoInsert ? activeWindow : undefined,
    appRules: payload.autoInsert ? appRules : [],
    customStyles,
  });
  const settings = resolved.effectiveSettings;

  const speechProviders = buildSpeechProviders(secrets);
  const groqKey = secrets.getDecryptedKey("groq");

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
    const startedAt = Date.now();
    const output = await runDictationPipeline({
      audioWav: wavBytes,
      durationMs: payload.durationMs,
      settings,
      customStyleInstructions: resolved.customStyleInstructions,
      dictionary,
      speechProviders,
      textProviders,
      speechModeOverride: payload.speechModeOverride,
    });

    let insertion: InsertionOutcome = {
      attempted: false,
      ok: true,
      method: "manual-only",
    };
    let pasteMs = 0;

    if (output.finalText && settings.autoPaste && payload.autoInsert) {
      const pasteStartedAt = Date.now();
      const targetAppHint = [
        resolved.targetAppLabel,
        activeWindow?.appName,
        activeWindow?.windowTitle,
        payload.targetAppLabel,
      ]
        .filter(Boolean)
        .join(" ");
      const insertRes = await inserter.insertText(output.finalText, {
        targetApp: targetAppHint || undefined,
      });
      pasteMs = Math.max(0, Date.now() - pasteStartedAt);
      insertion = {
        attempted: true,
        ok: insertRes.ok,
        method: insertRes.method,
        error: insertRes.error,
      };
    }

    const targetApp =
      resolved.targetAppLabel ??
      payload.targetAppLabel ??
      (payload.autoInsert ? "Active Window" : BRAND_NAME);
    const endToEndMs = Math.max(output.latency.totalMs + pasteMs, Date.now() - startedAt);

    let historyEntry: DictationHistoryEntry | undefined;
    if (settings.saveHistory && output.finalText) {
      historyEntry = db.addHistoryEntry({
        rawTranscript: output.rawTranscript,
        finalText: output.finalText,
        outputLanguage: settings.outputLanguage,
        outputScript: settings.outputScript,
        writingStyle: settings.writingStyle,
        correctionLevel: settings.correctionLevel,
        detectedLanguage: output.detectedLanguage,
        speechProvider: `${output.speechProviderName} (${output.speechModel})`,
        transformProvider: output.transformProviderName
          ? `${output.transformProviderName} (${output.transformModel ?? ""})`.trim()
          : undefined,
        targetApp,
        insertionMethod: insertion.method,
        sttMs: output.latency.sttMs,
        transformMs: output.latency.transformMs,
        totalMs: output.latency.totalMs,
      });
    }

    return {
      ok: true,
      output,
      insertion,
      historyEntry,
      telemetry: {
        audioDurationMs: payload.durationMs,
        audioBytes: wavBytes.byteLength,
        sttMs: output.latency.sttMs,
        transformMs: output.latency.transformMs,
        pasteMs,
        endToEndMs,
        targetApp,
        matchedRuleLabel: resolved.matchedRule?.label,
        activeCustomStyleName: resolved.activeCustomStyle?.name,
        effectiveLanguage: settings.outputLanguage,
        effectiveScript: settings.outputScript,
        effectiveStyle: settings.writingStyle,
        insertionMethod: insertion.method,
      },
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
