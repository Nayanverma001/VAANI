import { useEffect, useMemo, useRef, useState } from "react";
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
import { formatHotkeyLabel } from "./design/format.js";
import { TAB_VARIANTS } from "./design/motion.js";
import {
  BACKGROUND_PRESETS,
  THEME_PRESETS,
  applyDocumentAppearance,
  getThemePresetMeta,
  resolveThemePreset,
} from "./design/theme.js";
import { useDictationSession } from "./hooks/useDictationSession.js";
import {
  CollapsedNavChip,
  type ArcWorkspaceStats,
  type NavTab,
} from "./components/motion/ArcTabList.js";
import { SmoothScrollArea } from "./components/motion/SmoothScrollArea.js";
import { BackgroundStage } from "./components/BackgroundStage.js";
import { DictionaryPanel } from "./components/DictionaryPanel.js";
import { HistoryPanel } from "./components/HistoryPanel.js";
import { OnboardingPanel } from "./components/OnboardingPanel.js";
import { StylesPanel } from "./components/StylesPanel.js";
import { WorkspaceNavBar } from "./components/WorkspaceNavBar.js";
import { HomeView } from "./components/views/HomeView.js";
import { SettingsView } from "./components/views/SettingsView.js";

const TAB_ORDER: NavTab[] = ["home", "history", "dictionary", "styles", "settings"];

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [navOpen, setNavOpen] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("vaani.navOpen") !== "false";
    } catch {
      return true;
    }
  });
  const prevTabIndexRef = useRef(0);
  const [tabDirection, setTabDirection] = useState(1);

  function selectTab(next: NavTab) {
    const nextIdx = TAB_ORDER.indexOf(next);
    const prevIdx = prevTabIndexRef.current;
    if (nextIdx !== prevIdx) {
      setTabDirection(nextIdx > prevIdx ? 1 : -1);
      prevTabIndexRef.current = nextIdx;
    }
    setActiveTab(next);
  }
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

  useEffect(() => {
    try {
      window.localStorage.setItem("vaani.navOpen", navOpen ? "true" : "false");
    } catch {
      // Ignore storage access restriction
    }
  }, [navOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "b") {
        event.preventDefault();
        setNavOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const [systemPrefersDark, setSystemPrefersDark] = useState(() =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches,
  );

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mq) return undefined;
    const onChange = () => setSystemPrefersDark(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const resolvedPreset = useMemo(
    () => resolveThemePreset(settings.theme, systemPrefersDark),
    [settings.theme, systemPrefersDark],
  );
  const activePreset = useMemo(
    () => getThemePresetMeta(resolvedPreset),
    [resolvedPreset],
  );

  useEffect(() => {
    applyDocumentAppearance(resolvedPreset, settings.accentColor);
  }, [resolvedPreset, settings.accentColor]);

  async function patchSettings(patch: Partial<AppSettings>, feedback?: string) {
    const next = await window.flowApi.updateSettings(patch);
    setSettings(next);
    if (feedback) {
      setBannerNote(feedback);
    }
  }

  async function handleToggleTheme() {
    const order = THEME_PRESETS.map((preset) => preset.id);
    const currentIndex = order.indexOf(resolvedPreset);
    const nextPreset = order[(currentIndex + 1) % order.length] ?? "daylight";
    const usesPresetDefaultAccent = THEME_PRESETS.some(
      (preset) => preset.recommendedAccent.toLowerCase() === settings.accentColor.toLowerCase(),
    );
    await patchSettings({
      theme: nextPreset,
      ...(usesPresetDefaultAccent
        ? { accentColor: getThemePresetMeta(nextPreset).recommendedAccent }
        : {}),
    });
  }

  async function handleCycleBackground() {
    const order = BACKGROUND_PRESETS.map((item) => item.id);
    const currentIndex = order.indexOf(settings.backgroundStyle);
    const nextBg = order[(currentIndex + 1) % order.length] ?? "shape-waves";
    await patchSettings({ backgroundStyle: nextBg });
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

  const bgMeta =
    BACKGROUND_PRESETS.find((item) => item.id === settings.backgroundStyle) ?? BACKGROUND_PRESETS[0]!;
  const statusLabel = session.isRecording
    ? "Listening"
    : session.isProcessing
      ? "Formatting"
      : hotkeyStatus.error
        ? "Shortcut error"
        : "Ready";
  const arcStats: ArcWorkspaceStats = {
    historyCount: history.length,
    dictionaryCount: dictionary.length,
    customStylesCount: customStyles.length,
    appRulesCount: appRules.length,
    presetLabel: activePreset.label,
    bgLabel: bgMeta.label,
    accentColor: settings.accentColor,
    accent2: activePreset.base === "dark" ? "#38bdf8" : "#0284c7",
    hotkeyLabel: formatHotkeyLabel(settings.hotkey),
    languageLabel: settings.outputLanguage.toUpperCase(),
    isListening: session.isRecording,
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="vaani-grain relative flex h-screen w-screen flex-col overflow-hidden">
        {/* Full-bleed edge-to-edge animated canvas behind top bar & workspace */}
        <div
          className={`pointer-events-none absolute inset-0 z-0 [transition:opacity_350ms_ease] ${
            activeTab === "home" ? "opacity-100" : "opacity-55"
          }`}
        >
          <BackgroundStage
            backgroundStyle={settings.backgroundStyle}
            state={session.orbState}
            audioLevel={session.audioLevel}
            lowPower={settings.lowPowerVisuals}
            isHome={activeTab === "home"}
          />
        </div>

        <AnimatePresence initial={false}>
          {navOpen && (
            <WorkspaceNavBar
              activeTab={activeTab}
              onSelectTab={selectTab}
              onClose={() => setNavOpen(false)}
              activePreset={activePreset}
              onCycleTheme={() => void handleToggleTheme()}
              bgLabel={bgMeta.label}
              onCycleBackground={() => void handleCycleBackground()}
              statusLabel={statusLabel}
              isListening={session.isRecording}
              isProcessing={session.isProcessing}
              hasError={Boolean(hotkeyStatus.error || session.errorNote)}
              stats={arcStats}
            />
          )}
        </AnimatePresence>

        <main className="relative z-10 flex-1 overflow-hidden">
          {!navOpen && (
            <CollapsedNavChip
              activeTab={activeTab}
              onSelectTab={selectTab}
              onOpenNav={() => setNavOpen(true)}
              stats={arcStats}
            />
          )}

          <SmoothScrollArea
            resetKey={activeTab}
            className={
              activeTab === "home"
                ? "relative z-10 h-full w-full overflow-y-auto"
                : `relative z-10 h-full w-full overflow-y-auto px-6 pb-24 lg:px-10 ${
                    navOpen ? "pt-4" : "pt-16"
                  }`
            }
          >
            {bannerNote && (
              <div
                className={`vaani-glass relative z-20 mx-auto mb-5 flex max-w-6xl items-center justify-between rounded-xl border px-4 py-2.5 text-xs ${
                  activeTab === "home" ? "mx-6 mt-4 lg:mx-10" : ""
                }`}
                style={{
                  borderColor: "var(--accent)",
                }}
              >
                <span>{bannerNote}</span>
                <button
                  type="button"
                  onClick={() => setBannerNote("")}
                  className="cursor-pointer rounded px-2 py-0.5 opacity-75 [transition:opacity_150ms_ease,background-color_150ms_ease] hover:bg-[var(--surface-2)] hover:opacity-100"
                >
                  Dismiss
                </button>
              </div>
            )}

            <AnimatePresence mode="wait" initial={false} custom={tabDirection}>
              <motion.div
                key={activeTab}
                custom={tabDirection}
                variants={TAB_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                className={activeTab === "home" ? "min-h-full w-full" : "w-full"}
              >
                {activeTab === "home" && (
                  <HomeView
                    settings={settings}
                    hotkeyStatus={hotkeyStatus}
                    customStyles={customStyles}
                    session={session}
                    history={history}
                    navOpen={navOpen}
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
                      selectTab("home");
                    }}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </SmoothScrollArea>

          {(!settings.onboardingCompleted || showSetupGuide) && activeTab === "home" && (
            <div
              className="absolute inset-0 z-40 flex items-center justify-center overflow-y-auto px-6 py-8 lg:px-10"
              style={{
                backgroundColor: `color-mix(in srgb, ${activePreset.bgHex} 66%, transparent)`,
                backdropFilter: "blur(8px)",
              }}
            >
              <div className="w-full max-w-3xl">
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
            </div>
          )}
        </main>
      </div>
    </MotionConfig>
  );
}
