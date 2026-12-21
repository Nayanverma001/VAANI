import {
  BRAND_NAME,
  GeminiTextProvider,
  GroqSpeechProvider,
  GroqTextProvider,
  LocalWhisperSpeechProvider,
  OllamaTextProvider,
  ProviderError,
  SarvamSpeechProvider,
  SarvamStreamingTtsClient,
  SarvamTtsProvider,
  resolveEffectiveDictationConfig,
  runDictationPipeline,
  transcribeWithFallback,
  type ActiveWindowInfo,
  type AppSettings,
  type DictationHistoryEntry,
  type SpeechProvider,
  type TextTransformProvider,
  type TtsProvider,
} from "@flow/core";
import type {
  DictateAudioPayload,
  DictateIpcResult,
  InsertionOutcome,
  LocalEngineStatus,
} from "../shared/ipc.js";
import type { FlowDatabase } from "./db.js";
import type { TextInserterService } from "./inserter-service.js";
import type { EncryptedSecretStore } from "./secret-store.js";

export function buildSpeechProviders(
  secrets: EncryptedSecretStore,
  settings?: Pick<AppSettings, "providerPreference" | "localSttUrl">
): SpeechProvider[] {
  const providers: SpeechProvider[] = [];
  if (settings?.providerPreference === "local" && settings.localSttUrl) {
    providers.push(new LocalWhisperSpeechProvider({ endpoint: settings.localSttUrl }));
  }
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
  secrets: EncryptedSecretStore,
  settings?: Pick<AppSettings, "providerPreference" | "localLlmUrl" | "localLlmModel">
): TextTransformProvider[] {
  const providers: TextTransformProvider[] = [];
  if (settings?.providerPreference === "local" && settings.localLlmUrl) {
    providers.push(
      new OllamaTextProvider({
        baseUrl: settings.localLlmUrl,
        model: settings.localLlmModel,
      })
    );
  }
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

export async function probeLocalEngines(
  settings: Pick<AppSettings, "localSttUrl" | "localLlmUrl">
): Promise<LocalEngineStatus> {
  const result: LocalEngineStatus = {
    ollamaConnected: false,
    ollamaModels: [],
    whisperConnected: false,
  };

  const checkOllama = (async () => {
    try {
      const base = settings.localLlmUrl.trim().replace(/\/+$/, "");
      const url = new URL(base);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        result.ollamaError = "Use http:// or https:// for Ollama URL.";
        return;
      }
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 1600);
      try {
        const res = await fetch(`${base}/api/tags`, { signal: ctrl.signal });
        if (!res.ok) {
          result.ollamaError = `HTTP ${res.status}`;
          return;
        }
        const data = (await res.json()) as { models?: Array<{ name?: string }> };
        result.ollamaConnected = true;
        result.ollamaModels = (data.models ?? [])
          .map((m) => m.name)
          .filter((n): n is string => typeof n === "string" && n.length > 0);
      } finally {
        clearTimeout(timer);
      }
    } catch {
      result.ollamaError = "Not running on local URL";
    }
  })();

  const checkWhisper = (async () => {
    try {
      const raw = settings.localSttUrl.trim();
      const parsed = new URL(raw);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        result.whisperError = "Use http:// or https:// for Whisper URL.";
        return;
      }
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 1600);
      try {
        // Any HTTP response (including 405 Method Not Allowed on GET) proves server is listening
        await fetch(parsed.origin, { method: "GET", signal: ctrl.signal });
        result.whisperConnected = true;
      } finally {
        clearTimeout(timer);
      }
    } catch {
      result.whisperError = "Not running on local URL";
    }
  })();

  await Promise.all([checkOllama, checkWhisper]);
  return result;
}

export function buildTtsProviders(secrets: EncryptedSecretStore): TtsProvider[] {
  const providers: TtsProvider[] = [];
  const sarvamKey = secrets.getDecryptedKey("sarvam");
  if (sarvamKey) {
    providers.push(new SarvamTtsProvider({ apiKey: sarvamKey }));
  }
  return providers;
}

export function buildStreamingTtsClient(
  secrets: EncryptedSecretStore
): SarvamStreamingTtsClient | undefined {
  const sarvamKey = secrets.getDecryptedKey("sarvam");
  if (!sarvamKey) return undefined;
  return new SarvamStreamingTtsClient({ apiKey: sarvamKey });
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
  const providers = buildSpeechProviders(secrets, settings);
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

  const speechProviders = buildSpeechProviders(secrets, settings);
  const textProviders = buildTextTransformProviders(secrets, settings);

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
