import { useEffect, useMemo, useState } from "react";
import { MotionConfig, motion } from "motion/react";
import {
  Check,
  KeyRound,
  Languages,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
} from "lucide-react";
import {
  API_KEY_PROVIDERS,
  DEFAULT_APP_SETTINGS,
  SAME_AS_SPOKEN_CODE,
  SUPPORTED_LANGUAGES,
  findLanguageByCode,
  type ApiKeyProvider,
  type ApiKeyStatus,
  type AppSettings,
  type CorrectionLevel,
  type OutputScript,
  type WritingStyle,
} from "@flow/core";
import type { DesktopAppInfo } from "../../shared/ipc.js";

const PROVIDER_LABELS: Record<ApiKeyProvider, { name: string; hint: string }> = {
  sarvam: { name: "Sarvam AI", hint: "Route A — India-first speech & translation" },
  groq: { name: "Groq", hint: "Route B — Fast Whisper STT & Llama cleanup" },
  gemini: { name: "Google Gemini", hint: "Route B — Multimodal & text transform" },
  openai: { name: "OpenAI", hint: "Route B — Global speech & GPT cleanup" },
  deepgram: { name: "Deepgram", hint: "Route B — Streaming speech-to-text" },
};

const STYLES: Array<{ value: WritingStyle; label: string; desc: string }> = [
  { value: "casual", label: "Casual", desc: "Natural chat & WhatsApp tone" },
  { value: "formal", label: "Formal", desc: "Clean & respectful wording" },
  { value: "professional", label: "Professional", desc: "Polished & email-ready" },
  { value: "exact", label: "Exact words", desc: "Keep phrasing untouched" },
];

const CORRECTIONS: Array<{ value: CorrectionLevel; label: string; desc: string }> = [
  { value: "raw", label: "Raw", desc: "Translate/transcribe only" },
  { value: "light", label: "Light", desc: "Fix grammar & filler words" },
  { value: "polished", label: "Polished", desc: "Smooth phrasing gently" },
];

export function App() {
  const [appInfo, setAppInfo] = useState<DesktopAppInfo | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [keyStatus, setKeyStatus] = useState<ApiKeyStatus>({
    sarvam: false,
    groq: false,
    gemini: false,
    openai: false,
    deepgram: false,
  });
  const [keyDrafts, setKeyDrafts] = useState<Partial<Record<ApiKeyProvider, string>>>({});
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadInitialState() {
      try {
        const [info, loadedSettings, loadedKeys] = await Promise.all([
          window.flowApi.getAppInfo(),
          window.flowApi.getSettings(),
          window.flowApi.getKeyStatus(),
        ]);
        if (!active) return;
        setAppInfo(info);
        setSettings(loadedSettings);
        setKeyStatus(loadedKeys);
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadInitialState();

    const unsubscribe = window.flowApi.onSettingsChanged((next) => {
      setSettings(next);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const resolvedTheme = useMemo<"light" | "dark">(() => {
    if (settings.theme === "system") {
      return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    return settings.theme;
  }, [settings.theme]);

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
  }, [resolvedTheme]);

  const selectedLanguage = findLanguageByCode(settings.outputLanguage);
  const canUseRomanScript =
    settings.outputLanguage === SAME_AS_SPOKEN_CODE ||
    Boolean(selectedLanguage?.supportsRomanScript);

  async function patchSettings(patch: Partial<AppSettings>, feedback?: string) {
    const next = await window.flowApi.updateSettings(patch);
    setSettings(next);
    if (feedback) {
      setStatusMessage(feedback);
    }
  }

  async function handleSaveKey(provider: ApiKeyProvider) {
    const draft = (keyDrafts[provider] ?? "").trim();
    if (!draft) return;

    try {
      const nextStatus = await window.flowApi.setApiKey(provider, draft);
      setKeyStatus(nextStatus);
      setKeyDrafts((prev) => ({ ...prev, [provider]: "" }));
      setStatusMessage(`${PROVIDER_LABELS[provider].name} key encrypted in OS keychain.`);
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : "Could not save key.");
    }
  }

  async function handleDeleteKey(provider: ApiKeyProvider) {
    const nextStatus = await window.flowApi.deleteApiKey(provider);
    setKeyStatus(nextStatus);
    setStatusMessage(`${PROVIDER_LABELS[provider].name} key removed.`);
  }

  async function handleReset() {
    const reset = await window.flowApi.resetSettings();
    setSettings(reset);
    setStatusMessage("Settings reset to defaults.");
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm opacity-70">
        Loading Flow...
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen px-6 py-7 transition-colors">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="mx-auto max-w-4xl space-y-6"
        >
          {/* Header */}
          <header
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-5 py-4"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-sm"
                style={{ backgroundColor: "var(--accent)" }}
              >
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-semibold tracking-tight">
                    {appInfo?.name ?? "Flow"}
                  </h1>
                  <span
                    className="rounded-full px-2 py-0.5 text-xs font-medium"
                    style={{
                      backgroundColor: "var(--accent-soft)",
                      color: "var(--accent)",
                    }}
                  >
                    Step 2 • Ready
                  </span>
                </div>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Speak any language. Type clean text anywhere in your chosen language & script.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void patchSettings({
                    theme: resolvedTheme === "dark" ? "light" : "dark",
                  })
                }
                className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition hover:opacity-85"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                {resolvedTheme === "dark" ? (
                  <>
                    <Sun className="h-3.5 w-3.5" /> Light
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5" /> Dark
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleReset()}
                className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition hover:opacity-85"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            </div>
          </header>

          {statusMessage && (
            <div
              className="flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs"
              style={{
                backgroundColor: "var(--accent-soft)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <span>{statusMessage}</span>
              <button
                type="button"
                onClick={() => setStatusMessage("")}
                className="opacity-70 hover:opacity-100"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Output Language & Script */}
          <section
            className="space-y-4 rounded-2xl border p-5"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-center gap-2">
              <Languages className="h-4 w-4" style={{ color: "var(--accent)" }} />
              <h2 className="text-sm font-semibold">Output Language & Script</h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
                  Output language (saved automatically to SQLite)
                </span>
                <select
                  value={settings.outputLanguage}
                  onChange={(e) =>
                    void patchSettings(
                      { outputLanguage: e.target.value },
                      "Output language updated."
                    )
                  }
                  className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  <option value={SAME_AS_SPOKEN_CODE}>Same as spoken (clean up only)</option>
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.name} ({lang.nativeName})
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium" style={{ color: "var(--text-muted)" }}>
                  Output script
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { value: "native", label: "Native script" },
                      { value: "roman", label: "Roman / Hinglish" },
                    ] as Array<{ value: OutputScript; label: string }>
                  ).map((option) => {
                    const disabled = option.value === "roman" && !canUseRomanScript;
                    const active = settings.outputScript === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        disabled={disabled}
                        onClick={() =>
                          void patchSettings(
                            { outputScript: option.value },
                            `Script set to ${option.label}.`
                          )
                        }
                        className="rounded-xl border px-3 py-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40"
                        style={{
                          backgroundColor: active
                            ? "var(--accent-soft)"
                            : "var(--bg-subtle)",
                          borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                        }}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                {!canUseRomanScript && (
                  <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Roman toggle applies to Indian languages (e.g., Hinglish / Tanglish).
                  </p>
                )}
              </div>
            </div>

            {/* Writing style */}
            <div className="space-y-2 pt-1">
              <span className="block text-xs font-medium" style={{ color: "var(--text-muted)" }}>
                Writing style
              </span>
              <div className="grid gap-2 sm:grid-cols-4">
                {STYLES.map((style) => {
                  const active = settings.writingStyle === style.value;
                  return (
                    <button
                      key={style.value}
                      type="button"
                      onClick={() =>
                        void patchSettings(
                          { writingStyle: style.value },
                          `Style set to ${style.label}.`
                        )
                      }
                      className="rounded-xl border p-3 text-left transition"
                      style={{
                        backgroundColor: active
                          ? "var(--accent-soft)"
                          : "var(--bg-subtle)",
                        borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                      }}
                    >
                      <div className="text-xs font-semibold">{style.label}</div>
                      <div className="mt-0.5 text-[11px]" style={{ color: "var(--text-muted)" }}>
                        {style.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Correction level & Hotkey preview */}
            <div className="grid gap-4 pt-1 sm:grid-cols-2">
              <div className="space-y-2">
                <span className="block text-xs font-medium" style={{ color: "var(--text-muted)" }}>
                  Correction level
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {CORRECTIONS.map((item) => {
                    const active = settings.correctionLevel === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() =>
                          void patchSettings({ correctionLevel: item.value })
                        }
                        className="rounded-xl border p-2.5 text-left transition"
                        style={{
                          backgroundColor: active
                            ? "var(--accent-soft)"
                            : "var(--bg-subtle)",
                          borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                        }}
                      >
                        <div className="text-xs font-semibold">{item.label}</div>
                        <div
                          className="mt-0.5 text-[10px]"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {item.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium" style={{ color: "var(--text-muted)" }}>
                  Hotkey preference (live listener arrives in Step 3)
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={settings.hotkey}
                    onChange={(e) => void patchSettings({ hotkey: e.target.value })}
                    className="rounded-xl border px-3 py-2 text-xs font-medium outline-none"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <option value="RightAlt">Right Alt</option>
                    <option value="F9">F9</option>
                    <option value="F8">F8</option>
                    <option value="CapsLock">Caps Lock (later)</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      void patchSettings({
                        hotkeyMode: settings.hotkeyMode === "hold" ? "toggle" : "hold",
                      })
                    }
                    className="rounded-xl border px-3 py-2 text-xs font-medium"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    Mode: {settings.hotkeyMode === "hold" ? "Hold to talk" : "Tap to toggle"}
                  </button>
                </div>
                <label className="flex items-center gap-2 pt-1 text-xs">
                  <input
                    type="checkbox"
                    checked={settings.saveHistory}
                    onChange={(e) =>
                      void patchSettings({ saveHistory: e.target.checked })
                    }
                  />
                  <span>Save dictation history locally</span>
                </label>
              </div>
            </div>
          </section>

          {/* OS Keychain API Keys */}
          <section
            className="space-y-3 rounded-2xl border p-5"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4" style={{ color: "var(--accent)" }} />
                <h2 className="text-sm font-semibold">API Keys (OS Encrypted Keychain)</h2>
              </div>
              <span
                className="flex items-center gap-1 text-[11px]"
                style={{ color: "var(--text-muted)" }}
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Encrypted via OS secure storage
              </span>
            </div>

            <div className="space-y-2.5">
              {API_KEY_PROVIDERS.map((provider) => {
                const isSaved = keyStatus[provider];
                const meta = PROVIDER_LABELS[provider];
                return (
                  <div
                    key={provider}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <span>{meta.name}</span>
                        {isSaved && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-500">
                            <Check className="h-3 w-3" /> Saved
                          </span>
                        )}
                      </div>
                      <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                        {meta.hint}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="password"
                        value={keyDrafts[provider] ?? ""}
                        onChange={(e) =>
                          setKeyDrafts((prev) => ({
                            ...prev,
                            [provider]: e.target.value,
                          }))
                        }
                        placeholder={isSaved ? "Enter new key to replace" : "Paste API key"}
                        className="w-48 rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                        style={{
                          backgroundColor: "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-primary)",
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveKey(provider)}
                        disabled={!(keyDrafts[provider] ?? "").trim()}
                        className="rounded-lg px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40"
                        style={{ backgroundColor: "var(--accent)" }}
                      >
                        Save
                      </button>
                      {isSaved && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteKey(provider)}
                          title={`Remove ${meta.name} key`}
                          className="rounded-lg border p-1.5 opacity-75 hover:opacity-100"
                          style={{ borderColor: "var(--border-subtle)" }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </motion.div>
      </div>
    </MotionConfig>
  );
}
