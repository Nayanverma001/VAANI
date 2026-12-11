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
  type AppSettings,
  type AppStyleRule,
  type CorrectionLevel,
  type CustomStyle,
  type DictationHistoryEntry,
  type DictionaryEntry,
  type NewAppStyleRule,
  type NewCustomStyle,
  type NewDictionaryEntry,
  type OutputScript,
  type WritingStyle,
} from "@flow/core";
import type {
  ApiKeySourceMap,
  DesktopAppInfo,
  HotkeyStatus,
  OsReadinessStatus,
} from "../../shared/ipc.js";
import { DictionaryPanel } from "./components/DictionaryPanel.js";
import { HistoryPanel } from "./components/HistoryPanel.js";
import { OnboardingPanel } from "./components/OnboardingPanel.js";
import { RecorderPanel } from "./components/RecorderPanel.js";
import { StylesPanel } from "./components/StylesPanel.js";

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
  const [keySources, setKeySources] = useState<ApiKeySourceMap>({
    sarvam: "missing",
    groq: "missing",
    gemini: "missing",
    openai: "missing",
    deepgram: "missing",
  });
  const [keyDrafts, setKeyDrafts] = useState<Partial<Record<ApiKeyProvider, string>>>({});
  const [dictionary, setDictionary] = useState<DictionaryEntry[]>([]);
  const [history, setHistory] = useState<DictationHistoryEntry[]>([]);
  const [customStyles, setCustomStyles] = useState<CustomStyle[]>([]);
  const [appRules, setAppRules] = useState<AppStyleRule[]>([]);
  const [hotkeyStatus, setHotkeyStatus] = useState<HotkeyStatus>({
    active: false,
    hotkey: DEFAULT_APP_SETTINGS.hotkey,
    mode: DEFAULT_APP_SETTINGS.hotkeyMode,
    accessibilityRequired: false,
    capsLockWarning: false,
  });
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [osReadiness, setOsReadiness] = useState<OsReadinessStatus | null>(null);
  const [showSetupGuide, setShowSetupGuide] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);

  async function refreshOsReadiness() {
    const next = await window.flowApi.getOsReadiness();
    setOsReadiness(next);
  }

  useEffect(() => {
    let active = true;

    async function loadInitialState() {
      try {
        const [
          info,
          loadedSettings,
          loadedSources,
          loadedHotkeyStatus,
          loadedDict,
          loadedHistory,
          loadedStyles,
          loadedRules,
          loadedReadiness,
        ] = await Promise.all([
          window.flowApi.getAppInfo(),
          window.flowApi.getSettings(),
          window.flowApi.getKeySources(),
          window.flowApi.getHotkeyStatus(),
          window.flowApi.listDictionary(),
          window.flowApi.listHistory(50),
          window.flowApi.listCustomStyles(),
          window.flowApi.listAppRules(),
          window.flowApi.getOsReadiness(),
        ]);
        if (!active) return;
        setAppInfo(info);
        setSettings(loadedSettings);
        setKeySources(loadedSources);
        setHotkeyStatus(loadedHotkeyStatus);
        setDictionary(loadedDict);
        setHistory(loadedHistory);
        setCustomStyles(loadedStyles);
        setAppRules(loadedRules);
        setOsReadiness(loadedReadiness);
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadInitialState();

    const unsubscribeSettings = window.flowApi.onSettingsChanged((next) => {
      setSettings(next);
    });
    const unsubscribeHotkey = window.flowApi.onHotkeyStatusChanged((nextStatus) => {
      setHotkeyStatus(nextStatus);
      void window.flowApi.getOsReadiness().then(setOsReadiness);
    });
    const unsubscribeHistory = window.flowApi.onHistoryChanged(() => {
      void window.flowApi.listHistory(50).then(setHistory);
    });

    return () => {
      active = false;
      unsubscribeSettings();
      unsubscribeHotkey();
      unsubscribeHistory();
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
      const nextSources = await window.flowApi.setApiKey(provider, draft);
      setKeySources(nextSources);
      setKeyDrafts((prev) => ({ ...prev, [provider]: "" }));
      setStatusMessage(`${PROVIDER_LABELS[provider].name} key encrypted in OS keychain.`);
      void refreshOsReadiness();
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : "Could not save key.");
    }
  }

  async function handleDeleteKey(provider: ApiKeyProvider) {
    const nextSources = await window.flowApi.deleteApiKey(provider);
    setKeySources(nextSources);
    setStatusMessage(`${PROVIDER_LABELS[provider].name} key removed from OS keychain.`);
    void refreshOsReadiness();
  }

  async function handleAddDictionary(entry: NewDictionaryEntry) {
    await window.flowApi.addDictionaryEntry(entry);
    const updated = await window.flowApi.listDictionary();
    setDictionary(updated);
    setStatusMessage(`Added "${entry.term}" to your personal dictionary.`);
  }

  async function handleDeleteDictionary(id: string) {
    await window.flowApi.deleteDictionaryEntry(id);
    setDictionary((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleDeleteHistory(id: string) {
    await window.flowApi.deleteHistoryEntry(id);
    setHistory((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleClearHistory() {
    await window.flowApi.clearHistory();
    setHistory([]);
    setStatusMessage("History cleared.");
  }

  async function handleUpdateHistory(id: string, finalText: string) {
    const updated = await window.flowApi.updateHistoryEntry(id, finalText);
    if (updated) {
      setHistory((prev) => prev.map((item) => (item.id === id ? updated : item)));
      setStatusMessage("History updated — click any detected term below to teach Flow.");
    }
    return updated;
  }

  async function handleSelectCustomStyle(id: string | undefined) {
    await patchSettings(
      { activeCustomStyleId: id },
      id ? "Custom writing style enabled." : "Cleared custom style; using preset."
    );
  }

  async function handleAddCustomStyle(style: NewCustomStyle) {
    const created = await window.flowApi.addCustomStyle(style);
    const updated = await window.flowApi.listCustomStyles();
    setCustomStyles(updated);
    await patchSettings(
      { activeCustomStyleId: created.id },
      `Saved & activated "${created.name}".`
    );
  }

  async function handleDeleteCustomStyle(id: string) {
    await window.flowApi.deleteCustomStyle(id);
    const [updatedStyles, updatedRules] = await Promise.all([
      window.flowApi.listCustomStyles(),
      window.flowApi.listAppRules(),
    ]);
    setCustomStyles(updatedStyles);
    setAppRules(updatedRules);
  }

  async function handleAddAppRule(rule: NewAppStyleRule) {
    await window.flowApi.addAppRule(rule);
    const updated = await window.flowApi.listAppRules();
    setAppRules(updated);
    setStatusMessage(`Saved app rule for "${rule.appPattern}".`);
  }

  async function handleToggleAppRule(id: string, enabled: boolean) {
    await window.flowApi.setAppRuleEnabled(id, enabled);
    setAppRules((prev) =>
      prev.map((rule) => (rule.id === id ? { ...rule, enabled } : rule))
    );
  }

  async function handleDeleteAppRule(id: string) {
    await window.flowApi.deleteAppRule(id);
    setAppRules((prev) => prev.filter((rule) => rule.id !== id));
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
                    Step B • OS Readiness, Queue & Telemetry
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
                onClick={() => setShowSetupGuide((prev) => !prev)}
                className="rounded-xl border px-3 py-1.5 text-xs font-medium transition hover:opacity-85"
                style={{
                  backgroundColor: showSetupGuide ? "var(--accent-soft)" : "var(--bg-subtle)",
                  borderColor: showSetupGuide ? "var(--accent)" : "var(--border-subtle)",
                }}
              >
                Setup Guide
              </button>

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

          {(!settings.onboardingCompleted || showSetupGuide) && (
            <OnboardingPanel
              settings={settings}
              readiness={osReadiness}
              onRefreshReadiness={refreshOsReadiness}
              onUpdateSettings={patchSettings}
              onComplete={async () => {
                setShowSetupGuide(false);
                await patchSettings(
                  { onboardingCompleted: true },
                  "Setup complete! Hold your hotkey anywhere to dictate."
                );
              }}
              onDismiss={() => setShowSetupGuide(false)}
            />
          )}

          {/* Global Hotkey & Live Microphone Recorder */}
          <RecorderPanel
            settings={settings}
            hotkeyStatus={hotkeyStatus}
            historyEntries={history}
            onUpdateSettings={patchSettings}
          />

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
                          { writingStyle: style.value, activeCustomStyleId: undefined },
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

            {/* Correction level & Privacy */}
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

              <div className="flex flex-col justify-end space-y-2">
                <label className="flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs" style={{ backgroundColor: "var(--bg-subtle)", borderColor: "var(--border-subtle)" }}>
                  <input
                    type="checkbox"
                    checked={settings.saveHistory}
                    onChange={(e) =>
                      void patchSettings({ saveHistory: e.target.checked })
                    }
                  />
                  <span>Save dictation history locally</span>
                </label>

                <label className="flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs" style={{ backgroundColor: "var(--bg-subtle)", borderColor: "var(--border-subtle)" }}>
                  <input
                    type="checkbox"
                    checked={settings.launchAtLogin}
                    onChange={(e) =>
                      void patchSettings(
                        { launchAtLogin: e.target.checked },
                        e.target.checked
                          ? "Enabled auto-start on login (minimized to tray)."
                          : "Disabled auto-start on login."
                      )
                    }
                  />
                  <span>Launch Flow quietly at login</span>
                </label>
              </div>
            </div>
          </section>

          {/* Custom Styles & Per-App Auto Rules */}
          <StylesPanel
            customStyles={customStyles}
            activeCustomStyleId={settings.activeCustomStyleId}
            appRules={appRules}
            onSelectCustomStyle={handleSelectCustomStyle}
            onAddCustomStyle={handleAddCustomStyle}
            onDeleteCustomStyle={handleDeleteCustomStyle}
            onAddAppRule={handleAddAppRule}
            onToggleAppRule={handleToggleAppRule}
            onDeleteAppRule={handleDeleteAppRule}
            onDetectLastWindow={() => window.flowApi.getLastActiveWindow()}
          />

          {/* Recent History */}
          <HistoryPanel
            entries={history}
            onDelete={handleDeleteHistory}
            onClear={handleClearHistory}
            onUpdate={handleUpdateHistory}
            onLearnTerm={handleAddDictionary}
          />

          {/* Personal Dictionary */}
          <DictionaryPanel
            entries={dictionary}
            onAdd={handleAddDictionary}
            onDelete={handleDeleteDictionary}
          />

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
                const source = keySources[provider];
                const isInKeychain = source === "keychain";
                const isFromEnv = source === "env";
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
                        {isInKeychain && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-500">
                            <Check className="h-3 w-3" /> Keychain
                          </span>
                        )}
                        {isFromEnv && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium text-sky-400">
                            <Check className="h-3 w-3" /> Loaded from .env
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
                        placeholder={
                          isInKeychain || isFromEnv
                            ? "Enter new key to override"
                            : "Paste API key"
                        }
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
                      {isInKeychain && (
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
