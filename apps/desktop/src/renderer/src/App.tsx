import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import {
  DEFAULT_APP_SETTINGS,
  type AppSettings,
  type AppStyleRule,
  type CustomStyle,
  type DictationHistoryEntry,
  type DictionaryEntry,
  type NewAppStyleRule,
  type NewCustomStyle,
  type NewDictionaryEntry,
} from "@flow/core";
import type { HotkeyStatus, OsReadinessStatus } from "../../shared/ipc.js";
import { PAGE_TRANSITION } from "./design/motion.js";
import { useDictationSession } from "./hooks/useDictationSession.js";
import { DictionaryPanel } from "./components/DictionaryPanel.js";
import { HistoryPanel } from "./components/HistoryPanel.js";
import { NavigationRail, type NavTab } from "./components/NavigationRail.js";
import { OnboardingPanel } from "./components/OnboardingPanel.js";
import { StylesPanel } from "./components/StylesPanel.js";
import { DesignSystemView } from "./components/views/DesignSystemView.js";
import { HomeView } from "./components/views/HomeView.js";
import { SettingsView } from "./components/views/SettingsView.js";

function resolveInitialTab(): NavTab {
  if (typeof window === "undefined") return "home";
  const path = `${window.location.pathname}${window.location.hash}`.toLowerCase();
  return path.includes("/design") ? "design" : "home";
}

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>(resolveInitialTab);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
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
  const [osReadiness, setOsReadiness] = useState<OsReadinessStatus | null>(null);
  const [showSetupGuide, setShowSetupGuide] = useState(false);
  const [bannerNote, setBannerNote] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const session = useDictationSession(settings, hotkeyStatus, history);

  async function refreshOsReadiness() {
    const next = await window.flowApi.getOsReadiness();
    setOsReadiness(next);
  }

  useEffect(() => {
    let active = true;

    async function loadInitialState() {
      try {
        const [
          loadedSettings,
          loadedHotkeyStatus,
          loadedDict,
          loadedHistory,
          loadedStyles,
          loadedRules,
          loadedReadiness,
        ] = await Promise.all([
          window.flowApi.getSettings(),
          window.flowApi.getHotkeyStatus(),
          window.flowApi.listDictionary(),
          window.flowApi.listHistory(50),
          window.flowApi.listCustomStyles(),
          window.flowApi.listAppRules(),
          window.flowApi.getOsReadiness(),
        ]);
        if (!active) return;
        setSettings(loadedSettings);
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

  async function patchSettings(patch: Partial<AppSettings>, feedback?: string) {
    const next = await window.flowApi.updateSettings(patch);
    setSettings(next);
    if (feedback) {
      setBannerNote(feedback);
    }
  }

  async function handleToggleTheme() {
    await patchSettings({
      theme: resolvedTheme === "dark" ? "light" : "dark",
    });
  }

  async function handleAddDictionary(entry: NewDictionaryEntry) {
    await window.flowApi.addDictionaryEntry(entry);
    const updated = await window.flowApi.listDictionary();
    setDictionary(updated);
    setBannerNote(`Added "${entry.term}" to Dictionary.`);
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
    setBannerNote("History cleared.");
  }

  async function handleUpdateHistory(id: string, finalText: string) {
    const updated = await window.flowApi.updateHistoryEntry(id, finalText);
    if (updated) {
      setHistory((prev) => prev.map((item) => (item.id === id ? updated : item)));
      setBannerNote("Updated text — click any suggested word to teach Vaani.");
    }
    return updated;
  }

  async function handleSelectCustomStyle(id: string | undefined) {
    await patchSettings(
      { activeCustomStyleId: id },
      id ? "Custom style enabled." : "Switched back to standard tone."
    );
  }

  async function handleAddCustomStyle(style: NewCustomStyle) {
    const created = await window.flowApi.addCustomStyle(style);
    const updated = await window.flowApi.listCustomStyles();
    setCustomStyles(updated);
    await patchSettings(
      { activeCustomStyleId: created.id },
      `Saved & enabled "${created.name}".`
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
    setBannerNote(`Added automatic rule for "${rule.appPattern}".`);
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
    setBannerNote("Settings restored to defaults.");
  }

  async function handleImportEnvFile() {
    const res = await window.flowApi.importEnvKeysFile();
    if (res.canceled) return;
    if (res.error) {
      setBannerNote(res.error);
      return;
    }
    await refreshOsReadiness();
    setBannerNote(
      `Imported ${res.importedProviders.length} provider key${
        res.importedProviders.length === 1 ? "" : "s"
      } securely into OS keychain (${res.importedProviders.join(", ")}).`
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm opacity-65">
        Starting Vaani
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="vaani-grain flex h-screen w-screen overflow-hidden">
        <NavigationRail
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          resolvedTheme={resolvedTheme}
          onToggleTheme={() => void handleToggleTheme()}
          isListening={session.isRecording}
          hotkey={settings.hotkey}
        />

        <main
          className={
            activeTab === "home"
              ? "relative flex-1 overflow-y-auto"
              : "flex-1 overflow-y-auto px-6 pt-7 pb-24 lg:px-10"
          }
        >
          {bannerNote && (
            <div
              className={`relative z-20 mx-auto mb-5 flex max-w-6xl items-center justify-between rounded-xl border px-4 py-2.5 text-xs ${
                activeTab === "home" ? "mx-6 mt-5 lg:mx-10" : ""
              }`}
              style={{
                backgroundColor: "var(--accent-soft)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <span>{bannerNote}</span>
              <button
                type="button"
                onClick={() => setBannerNote("")}
                className="opacity-70 hover:opacity-100"
              >
                Dismiss
              </button>
            </div>
          )}

          {(!settings.onboardingCompleted || showSetupGuide) && activeTab === "home" && (
            <div className="relative z-20 px-6 pt-5 lg:px-10">
              <OnboardingPanel
                settings={settings}
                readiness={osReadiness}
                onRefreshReadiness={refreshOsReadiness}
                onUpdateSettings={patchSettings}
                onImportEnvFile={handleImportEnvFile}
                onComplete={async () => {
                  setShowSetupGuide(false);
                  await patchSettings(
                    { onboardingCompleted: true },
                    "All set — hold your shortcut anywhere to speak."
                  );
                }}
                onDismiss={() => setShowSetupGuide(false)}
              />
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              {...PAGE_TRANSITION}
              className={activeTab === "home" ? "h-full w-full" : undefined}
            >
              {activeTab === "home" && (
                <HomeView
                  settings={settings}
                  hotkeyStatus={hotkeyStatus}
                  customStyles={customStyles}
                  session={session}
                  history={history}
                  onUpdateSettings={patchSettings}
                />
              )}

              {activeTab === "history" && (
                <HistoryPanel
                  entries={history}
                  onDelete={handleDeleteHistory}
                  onClear={handleClearHistory}
                  onUpdate={handleUpdateHistory}
                  onLearnTerm={handleAddDictionary}
                />
              )}

              {activeTab === "dictionary" && (
                <DictionaryPanel
                  entries={dictionary}
                  onAdd={handleAddDictionary}
                  onDelete={handleDeleteDictionary}
                />
              )}

              {activeTab === "styles" && (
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
              )}

              {activeTab === "settings" && (
                <SettingsView
                  settings={settings}
                  osReadiness={osReadiness}
                  session={session}
                  onUpdateSettings={patchSettings}
                  onResetDefaults={handleReset}
                  onImportEnvFile={handleImportEnvFile}
                  onOpenSetupGuide={() => {
                    setShowSetupGuide(true);
                    setActiveTab("home");
                  }}
                />
              )}

              {activeTab === "design" && (
                <DesignSystemView
                  resolvedTheme={resolvedTheme}
                  onToggleTheme={() => void handleToggleTheme()}
                  lowPowerVisuals={settings.lowPowerVisuals}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </MotionConfig>
  );
}
