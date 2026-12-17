import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  KeyRound,
  Orbit,
  Palette,
  Radio,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Type,
} from "lucide-react";
import {
  SUPPORTED_MEETING_MARK_HOTKEYS,
  normalizeHexColor,
  type AppSettings,
  type BackgroundStyle,
  type ExplainLevel,
  type FontStyle,
  type HotkeyMode,
  type MeetingMode,
  type OrbStyle,
  type ProviderPreference,
  type ThemeMode,
} from "@flow/core";
import {
  EXPLAIN_LEVEL_OPTIONS,
  MEETING_MODE_OPTIONS,
  SUPPORTED_HOTKEY_OPTIONS,
  SUPPORTED_SAMJHAO_HOTKEY_OPTIONS,
  type OsReadinessStatus,
} from "../../../../shared/ipc.js";
import { LATENCY_TARGET_MS } from "../../audio/retry-queue.js";
import {
  ACCENT_PRESETS,
  BACKGROUND_PRESETS,
  FONT_PRESETS,
  ORB_PRESETS,
  THEME_PRESETS,
  resolveThemePreset,
} from "../../design/theme.js";
import type { DictationSession } from "../../hooks/useDictationSession.js";
import { RubberSegment } from "../react-bits/RubberSegment.js";
import { SquishSwitch } from "../react-bits/SquishSwitch.js";
import { StatusMark } from "../react-bits/StatusMark.js";
import { Button } from "../ui/button.js";
import { VaaniSelect } from "../ui/vaani-select.js";

interface SettingsViewProps {
  settings: AppSettings;
  osReadiness: OsReadinessStatus | null;
  session: DictationSession;
  onUpdateSettings: (patch: Partial<AppSettings>, feedback?: string) => Promise<void>;
  onResetDefaults: () => Promise<void>;
  onOpenSetupGuide: () => void;
  onImportEnvFile: () => Promise<void>;
}

const PROVIDER_ROUTES: Array<{ value: ProviderPreference; label: string; desc: string }> = [
  {
    value: "auto",
    label: "Smart Default",
    desc: "Sarvam speech for Indian languages, Gemini/Groq fallback automatically.",
  },
  {
    value: "sarvam",
    label: "India-First (Sarvam)",
    desc: "Prioritizes Sarvam Saaras across Hindi, Hinglish, Tamil & regional accents.",
  },
  {
    value: "global",
    label: "Speed-First (Groq)",
    desc: "Fast Whisper & Qwen inference when lowest latency matters most.",
  },
];

export function SettingsView({
  settings,
  osReadiness,
  session,
  onUpdateSettings,
  onResetDefaults,
  onOpenSetupGuide,
  onImportEnvFile,
}: SettingsViewProps) {
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [importingKeys, setImportingKeys] = useState(false);
  const [outputDevices, setOutputDevices] = useState<Array<{ deviceId: string; label: string }>>([]);

  const refreshOutputDevices = useCallback(async () => {
    try {
      const devices = await navigator.mediaDevices?.enumerateDevices();
      if (!devices) return;
      const outputs = devices
        .filter((d) => d.kind === "audiooutput" && d.deviceId !== "default")
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label.trim() || `Playback device ${idx + 1}`,
        }));
      setOutputDevices(outputs);
    } catch {
      // Ignore if enumerateDevices unavailable cleanly
    }
  }, []);

  useEffect(() => {
    void refreshOutputDevices();
  }, [refreshOutputDevices]);

  async function handleImportKeysClick() {
    setImportingKeys(true);
    try {
      await onImportEnvFile();
    } finally {
      setImportingKeys(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-normal tracking-wider">Settings</h1>
          <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
            Configure shortcut, microphone, appearance, and privacy controls
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onOpenSetupGuide}>
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} /> Setup guide
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void onResetDefaults()}>
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} /> Reset
          </Button>
        </div>
      </div>

      {/* Shortcut & Voice Input */}
      <section
        className="vaani-glass space-y-4 rounded-2xl border p-5"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <h2 className="font-display text-[17px] font-normal tracking-wider">Shortcut and microphone</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <span className="block text-xs" style={{ color: "var(--muted)" }}>
              Global dictation key
            </span>
            <VaaniSelect
              ariaLabel="Global dictation key"
              className="w-full"
              value={settings.hotkey}
              onValueChange={(val) =>
                void onUpdateSettings({ hotkey: val }, "Hotkey updated.")
              }
              options={SUPPORTED_HOTKEY_OPTIONS}
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs" style={{ color: "var(--muted)" }}>
              Press behavior
            </span>
            <RubberSegment
              size="md"
              className="w-full"
              aria-label="Press behavior"
              value={settings.hotkeyMode}
              onChange={(mode) =>
                void onUpdateSettings({ hotkeyMode: mode as HotkeyMode })
              }
              items={[
                { value: "hold", label: "Hold to speak" },
                { value: "toggle", label: "Tap to toggle" },
              ]}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="flex items-center justify-between text-xs" style={{ color: "var(--muted)" }}>
            <span>Microphone input</span>
            <button
              type="button"
              onClick={() => void session.refreshDevices()}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-0.5 [transition:background-color_150ms_ease,color_150ms_ease,transform_140ms_ease] hover:bg-[var(--surface-2)] hover:text-[var(--text)] active:scale-95"
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} /> Refresh list
            </button>
          </span>
          <VaaniSelect
            ariaLabel="Microphone input"
            className="w-full"
            value={settings.micDeviceId}
            onValueChange={(val) =>
              void onUpdateSettings({ micDeviceId: val }, "Microphone updated.")
            }
            options={[
              { value: "default", label: "System default microphone" },
              ...session.devices.map((mic) => ({
                value: mic.deviceId,
                label: mic.label,
              })),
            ]}
          />
          {session.devices.length === 0 && (
            <span className="block text-xs" style={{ color: "var(--accent)" }}>
              No microphone detected — plug one in or allow mic access in OS Privacy Settings
            </span>
          )}
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs" style={{ color: "var(--muted)" }}>
            Speech engine routing
          </span>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {PROVIDER_ROUTES.map((route) => {
              const active = settings.providerPreference === route.value;
              return (
                <button
                  key={route.value}
                  type="button"
                  onClick={() =>
                    void onUpdateSettings({ providerPreference: route.value })
                  }
                  className="vaani-btn-sheen cursor-pointer rounded-xl border p-3.5 text-left [transition:transform_180ms_cubic-bezier(0.22,1,0.36,1),background-color_160ms_ease,border-color_180ms_ease,box-shadow_220ms_ease] hover:-translate-y-[2px] hover:border-[var(--accent)]/75 hover:bg-[var(--surface-2)] hover:shadow-[0_10px_24px_-8px_var(--accent-soft)] active:scale-[0.985]"
                  style={{
                    backgroundColor: active ? "var(--accent-soft)" : "var(--surface-2)",
                    borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                  }}
                >
                  <div className="text-xs font-medium">{route.label}</div>
                  <div className="mt-1 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
                    {route.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Appearance & Performance */}
      <section
        className="vaani-glass space-y-5 rounded-2xl border p-5"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-[17px] font-normal tracking-wider">Appearance and comfort</h2>
            <p className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>
              Customize canvas polarity, accent color, and animated shaders
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onUpdateSettings({ theme: "system" as ThemeMode })}
            className="vaani-btn-sheen cursor-pointer rounded-full border px-3 py-1 text-xs font-medium [transition:transform_140ms_ease,border-color_150ms_ease,background-color_150ms_ease] hover:-translate-y-0.5 hover:border-[var(--accent)]"
            style={{
              backgroundColor: settings.theme === "system" ? "var(--accent-soft)" : "var(--surface-2)",
              borderColor: settings.theme === "system" ? "var(--accent)" : "var(--border-subtle)",
              color: settings.theme === "system" ? "var(--text)" : "var(--muted)",
            }}
          >
            {settings.theme === "system" ? "Following OS ✓" : "Follow OS"}
          </button>
        </div>

        {/* Theme presets */}
        <div className="space-y-2">
          <span className="block text-xs" style={{ color: "var(--muted)" }}>
            Color palette theme
          </span>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {THEME_PRESETS.map((preset) => {
              const resolvedId = resolveThemePreset(settings.theme);
              const active = settings.theme !== "system" && resolvedId === preset.id;
              const usesDefaultAccent = THEME_PRESETS.some(
                (item) => item.recommendedAccent.toLowerCase() === settings.accentColor.toLowerCase(),
              );
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    void onUpdateSettings({
                      theme: preset.id,
                      ...(usesDefaultAccent ? { accentColor: preset.recommendedAccent } : {}),
                    })
                  }
                  className="vaani-btn-sheen cursor-pointer rounded-xl border p-3 text-left [transition:transform_170ms_cubic-bezier(0.22,1,0.36,1),border-color_160ms_ease,box-shadow_200ms_ease] hover:-translate-y-0.5 hover:border-[var(--accent)]/80 hover:shadow-[0_10px_22px_-8px_var(--accent-soft)] active:scale-[0.985]"
                  style={{
                    backgroundColor: active ? "var(--accent-soft)" : "var(--surface-2)",
                    borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-4 w-4 rounded-full border"
                        style={{ backgroundColor: preset.bgHex, borderColor: "var(--border-subtle)" }}
                      />
                      <span
                        className="h-4 w-4 -ml-2 rounded-full border"
                        style={{ backgroundColor: preset.surfaceHex, borderColor: "var(--border-subtle)" }}
                      />
                      <span
                        className="h-4 w-4 -ml-2 rounded-full border"
                        style={{
                          backgroundColor: preset.recommendedAccent,
                          borderColor: "var(--border-subtle)",
                        }}
                      />
                    </span>
                    {active && (
                      <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2} style={{ color: "var(--accent)" }} />
                    )}
                  </div>
                  <div className="mt-2.5 text-xs font-medium">{preset.label}</div>
                  <div className="mt-0.5 text-[11px] leading-snug" style={{ color: "var(--muted)" }}>
                    {preset.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Accent color swatches + custom picker */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span style={{ color: "var(--muted)" }}>Accent color</span>
            <span className="font-mono-key text-[11px]" style={{ color: "var(--muted)" }}>
              {normalizeHexColor(settings.accentColor).toUpperCase()}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {ACCENT_PRESETS.map((swatch) => {
              const normalizedCurrent = normalizeHexColor(settings.accentColor).toLowerCase();
              const active = normalizedCurrent === swatch.hex.toLowerCase();
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  title={swatch.label}
                  aria-label={`Accent ${swatch.label}`}
                  onClick={() => void onUpdateSettings({ accentColor: swatch.hex })}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium [transition:transform_140ms_ease,border-color_150ms_ease] hover:-translate-y-0.5 active:scale-95"
                  style={{
                    backgroundColor: active ? "var(--accent-soft)" : "var(--surface-2)",
                    borderColor: active ? swatch.hex : "var(--border-subtle)",
                    color: active ? "var(--text)" : "var(--muted)",
                  }}
                >
                  <span
                    className="flex h-3.5 w-3.5 items-center justify-center rounded-full"
                    style={{ backgroundColor: swatch.hex }}
                  >
                    {active && <Check className="h-2.5 w-2.5 text-white" strokeWidth={2.4} />}
                  </span>
                  <span>{swatch.label}</span>
                </button>
              );
            })}

            <label
              className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-full border px-2.5 text-xs font-medium [transition:transform_140ms_ease,border-color_150ms_ease] hover:-translate-y-0.5 hover:border-[var(--accent)]"
              style={{
                backgroundColor: "var(--surface-2)",
                borderColor: "var(--border-subtle)",
                color: "var(--text)",
              }}
              title="Pick custom hex color"
            >
              <Palette className="h-3.5 w-3.5" strokeWidth={1.6} style={{ color: "var(--accent)" }} />
              <span>Custom</span>
              <input
                type="color"
                aria-label="Custom accent color"
                value={normalizeHexColor(settings.accentColor)}
                onChange={(event) =>
                  void onUpdateSettings({ accentColor: normalizeHexColor(event.target.value) })
                }
                className="h-5 w-5 cursor-pointer rounded-full border-0 bg-transparent p-0"
              />
            </label>
          </div>
        </div>

        {/* Animated backdrop selector */}
        <div className="space-y-2">
          <span className="block text-xs" style={{ color: "var(--muted)" }}>
            Animated backdrop
          </span>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {BACKGROUND_PRESETS.map((bg) => {
              const active = settings.backgroundStyle === bg.id;
              return (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => void onUpdateSettings({ backgroundStyle: bg.id as BackgroundStyle })}
                  className="vaani-btn-sheen cursor-pointer rounded-xl border p-3 text-left [transition:transform_170ms_cubic-bezier(0.22,1,0.36,1),border-color_160ms_ease,box-shadow_200ms_ease] hover:-translate-y-0.5 hover:border-[var(--accent)]/80 hover:shadow-[0_10px_22px_-8px_var(--accent-soft)] active:scale-[0.985]"
                  style={{
                    backgroundColor: active ? "var(--accent-soft)" : "var(--surface-2)",
                    borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                      <Sparkles
                        className="h-3.5 w-3.5 shrink-0"
                        strokeWidth={1.6}
                        style={{ color: active ? "var(--accent)" : "var(--muted)" }}
                      />
                      {bg.label}
                    </span>
                    {active && (
                      <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2} style={{ color: "var(--accent)" }} />
                    )}
                  </div>
                  <div className="mt-1 text-[11px] leading-snug" style={{ color: "var(--muted)" }}>
                    {bg.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Typography preset selector */}
        <div className="space-y-2">
          <span className="block text-xs" style={{ color: "var(--muted)" }}>
            Typography
          </span>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {FONT_PRESETS.map((font) => {
              const active = settings.fontStyle === font.id;
              return (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => void onUpdateSettings({ fontStyle: font.id as FontStyle })}
                  className="vaani-btn-sheen cursor-pointer rounded-xl border p-3 text-left [transition:transform_170ms_cubic-bezier(0.22,1,0.36,1),border-color_160ms_ease,box-shadow_200ms_ease] hover:-translate-y-0.5 hover:border-[var(--accent)]/80 hover:shadow-[0_10px_22px_-8px_var(--accent-soft)] active:scale-[0.985]"
                  style={{
                    backgroundColor: active ? "var(--accent-soft)" : "var(--surface-2)",
                    borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                      <Type
                        className="h-3.5 w-3.5 shrink-0"
                        strokeWidth={1.6}
                        style={{ color: active ? "var(--accent)" : "var(--muted)" }}
                      />
                      {font.label}
                    </span>
                    {active && (
                      <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2} style={{ color: "var(--accent)" }} />
                    )}
                  </div>
                  <div
                    className="mt-1.5 text-lg leading-tight"
                    style={{ fontFamily: font.displaySampleFont, color: "var(--text)" }}
                  >
                    Vaani
                  </div>
                  <div
                    className="mt-1 text-[11px] leading-snug"
                    style={{ fontFamily: font.bodySampleFont, color: "var(--muted)" }}
                  >
                    {font.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Voice Orb selector */}
        <div className="space-y-2">
          <span className="block text-xs" style={{ color: "var(--muted)" }}>
            Voice Orb Style
          </span>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {ORB_PRESETS.map((orb) => {
              const active = settings.orbStyle === orb.id;
              return (
                <button
                  key={orb.id}
                  type="button"
                  onClick={() => void onUpdateSettings({ orbStyle: orb.id as OrbStyle })}
                  className="vaani-btn-sheen cursor-pointer rounded-xl border p-3 text-left [transition:transform_170ms_cubic-bezier(0.22,1,0.36,1),border-color_160ms_ease,box-shadow_200ms_ease] hover:-translate-y-0.5 hover:border-[var(--accent)]/80 hover:shadow-[0_10px_22px_-8px_var(--accent-soft)] active:scale-[0.985]"
                  style={{
                    backgroundColor: active ? "var(--accent-soft)" : "var(--surface-2)",
                    borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                      <Orbit
                        className="h-3.5 w-3.5 shrink-0"
                        strokeWidth={1.6}
                        style={{ color: active ? "var(--accent)" : "var(--muted)" }}
                      />
                      {orb.label}
                    </span>
                    {active && (
                      <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2} style={{ color: "var(--accent)" }} />
                    )}
                  </div>
                  <div className="mt-1 text-[11px] leading-snug" style={{ color: "var(--muted)" }}>
                    {orb.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5 text-xs">
          <div
            className="flex items-center justify-between gap-4 rounded-xl border px-4 py-3"
            style={{ backgroundColor: "var(--surface-2)", borderColor: "var(--border-subtle)" }}
          >
            <div>
              <div className="font-medium">Bottom floating indicator dock</div>
              <div className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>
                Keeps a subtle click-to-speak capsule docked at the bottom edge of your screen
              </div>
            </div>
            <SquishSwitch
              checked={settings.showFloatingDock}
              onChange={(checked) => void onUpdateSettings({ showFloatingDock: checked })}
              ariaLabel="Toggle bottom floating indicator dock"
            />
          </div>

          <div
            className="flex items-center justify-between gap-4 rounded-xl border px-4 py-3"
            style={{ backgroundColor: "var(--surface-2)", borderColor: "var(--border-subtle)" }}
          >
            <div>
              <div className="font-medium">Low-power visuals</div>
              <div className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>
                Replaces the 3D WebGL Voice Orb with a lightweight 2D control to reduce GPU load
              </div>
            </div>
            <SquishSwitch
              checked={settings.lowPowerVisuals}
              onChange={(checked) => void onUpdateSettings({ lowPowerVisuals: checked })}
              ariaLabel="Toggle low-power visuals"
            />
          </div>
        </div>
      </section>

      {/* Samjhao Mode */}
      <section
        className="vaani-glass space-y-4 rounded-2xl border p-5 text-xs"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[17px] font-normal tracking-wider">Samjhao explainer</h2>
            <p className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>
              Press <code className="font-mono-key">{settings.samjhaoHotkey}</code> on any selected text anywhere on your desktop
            </p>
          </div>
          <SquishSwitch
            checked={settings.samjhaoEnabled}
            onChange={(checked) =>
              void onUpdateSettings(
                { samjhaoEnabled: checked },
                checked ? "Samjhao explainer enabled." : "Samjhao explainer paused."
              )
            }
            ariaLabel="Toggle Samjhao explainer hotkey"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <span className="block text-xs" style={{ color: "var(--muted)" }}>
              Samjhao global hotkey
            </span>
            <VaaniSelect
              ariaLabel="Samjhao global hotkey"
              className="w-full"
              value={settings.samjhaoHotkey}
              onValueChange={(val) =>
                void onUpdateSettings({ samjhaoHotkey: val }, "Samjhao shortcut updated.")
              }
              options={SUPPORTED_SAMJHAO_HOTKEY_OPTIONS}
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs" style={{ color: "var(--muted)" }}>
              Explanation language
            </span>
            <VaaniSelect
              ariaLabel="Samjhao explanation language"
              className="w-full"
              value={settings.samjhaoOutputLanguage}
              onValueChange={(val) =>
                void onUpdateSettings({ samjhaoOutputLanguage: val })
              }
              options={[
                { value: "follow", label: "Follow dictation language" },
                { value: "en", label: "English / Hinglish" },
                { value: "hi", label: "Hindi" },
                { value: "mr", label: "Marathi" },
                { value: "ta", label: "Tamil" },
                { value: "te", label: "Telugu" },
                { value: "bn", label: "Bengali" },
              ]}
            />
          </div>
        </div>

        {(settings.hotkey === "AnyAlt" || settings.hotkey === "LeftAlt") &&
          settings.samjhaoHotkey.startsWith("Alt+") && (
            <div
              className="flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
              style={{
                borderColor: "var(--danger)",
                backgroundColor: "var(--danger-soft)",
              }}
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                style={{ color: "var(--danger)" }}
              />
              <span>
                Dictation key <code className="font-mono-key">{settings.hotkey}</code> shares Left Alt
                with <code className="font-mono-key">{settings.samjhaoHotkey}</code>. Use{" "}
                <code className="font-mono-key">Ctrl+Shift+E</code> or{" "}
                <code className="font-mono-key">Right Alt</code> for dictation to avoid conflict.
              </span>
            </div>
          )}

        <div className="space-y-1.5">
          <span className="block text-xs" style={{ color: "var(--muted)" }}>
            Default explanation level
          </span>
          <RubberSegment
            size="sm"
            className="w-full"
            aria-label="Default explanation level"
            value={settings.samjhaoLevel}
            onChange={(level) =>
              void onUpdateSettings({ samjhaoLevel: level as ExplainLevel })
            }
            items={EXPLAIN_LEVEL_OPTIONS.map((opt) => ({
              value: opt.id,
              label: opt.shortLabel,
            }))}
          />
        </div>
      </section>

      {/* Meeting Interpreter */}
      <section
        className="vaani-glass space-y-4 rounded-2xl border p-5 text-xs"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-[17px] font-normal tracking-wider">Meeting interpreter</h2>
            <p className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>
              RAM-only live captions &amp; local headphone voice interpretation
            </p>
          </div>
          <Radio className="h-4 w-4 shrink-0" style={{ color: "var(--accent)" }} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <span className="block text-xs" style={{ color: "var(--muted)" }}>
              Default meeting mode
            </span>
            <VaaniSelect
              ariaLabel="Default meeting mode"
              className="w-full"
              value={settings.meetingMode}
              onValueChange={(val) =>
                void onUpdateSettings({ meetingMode: val as MeetingMode })
              }
              options={MEETING_MODE_OPTIONS.map((opt) => ({
                value: opt.id,
                label: opt.label,
              }))}
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs" style={{ color: "var(--muted)" }}>
              Mark important phrase shortcut
            </span>
            <VaaniSelect
              ariaLabel="Meeting mark important hotkey"
              className="w-full"
              value={settings.meetingMarkHotkey}
              onValueChange={(val) =>
                void onUpdateSettings({ meetingMarkHotkey: val }, "Meeting shortcut updated.")
              }
              options={SUPPORTED_MEETING_MARK_HOTKEYS.map((hk) => ({
                value: hk,
                label: hk,
              }))}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="flex items-center justify-between text-xs" style={{ color: "var(--muted)" }}>
            <span>Local playback speaker / headphones</span>
            <button
              type="button"
              onClick={() => void refreshOutputDevices()}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-0.5 [transition:background-color_150ms_ease,color_150ms_ease] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} /> Refresh outputs
            </button>
          </span>
          <VaaniSelect
            ariaLabel="Meeting output speaker device"
            className="w-full"
            value={settings.meetingOutputDeviceId}
            onValueChange={(val) =>
              void onUpdateSettings({ meetingOutputDeviceId: val }, "Playback device updated.")
            }
            options={[
              { value: "default", label: "System default headphones / speakers" },
              ...outputDevices.map((d) => ({
                value: d.deviceId,
                label: d.label,
              })),
            ]}
          />
        </div>
      </section>

      {/* Behavior & Privacy (zero raw API key inputs per design brief) */}
      <section
        className="vaani-glass space-y-3 rounded-2xl border p-5 text-xs"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[17px] font-normal tracking-wider">Privacy and startup</h2>
          <StatusMark
            status={osReadiness?.hasSpeechKey ? "done" : "failed"}
            doneColor="var(--accent-2)"
            errorColor="var(--danger)"
            size={16}
            fontSize={12}
            label={
              osReadiness?.hasSpeechKey
                ? "Encrypted keys active"
                : "Import .env keys file"
            }
          />
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3"
          style={{ backgroundColor: "var(--surface-2)", borderColor: "var(--border-subtle)" }}
        >
          <div>
            <div className="font-medium">OS Keychain API import</div>
            <div className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>
              Load keys from a <code className="font-mono-key">.env</code> file into encrypted OS storage. Keys never appear in the interface.
            </div>
          </div>
          <Button
            variant="outline"
            size="xs"
            disabled={importingKeys}
            onClick={() => void handleImportKeysClick()}
          >
            <KeyRound className="h-3.5 w-3.5" strokeWidth={1.5} />
            {importingKeys ? "Importing" : "Import .env keys"}
          </Button>
        </div>

        <div
          className="flex items-center justify-between gap-4 rounded-xl border px-4 py-3"
          style={{ backgroundColor: "var(--surface-2)", borderColor: "var(--border-subtle)" }}
        >
          <div>
            <div className="font-medium">Auto-paste directly at cursor</div>
            <div className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>
              Restores your previous clipboard right after pasting (Undo anytime with Ctrl+Alt+Z)
            </div>
          </div>
          <SquishSwitch
            checked={settings.autoPaste}
            onChange={(checked) => void onUpdateSettings({ autoPaste: checked })}
            ariaLabel="Toggle auto-paste directly at cursor"
          />
        </div>

        <div
          className="flex items-center justify-between gap-4 rounded-xl border px-4 py-3"
          style={{ backgroundColor: "var(--surface-2)", borderColor: "var(--border-subtle)" }}
        >
          <div>
            <div className="font-medium">Save dictation history on this device</div>
            <div className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>
              Audio recordings stay in memory and are discarded once transcription completes
            </div>
          </div>
          <SquishSwitch
            checked={settings.saveHistory}
            onChange={(checked) => void onUpdateSettings({ saveHistory: checked })}
            ariaLabel="Toggle saving dictation history"
          />
        </div>

        <div
          className="flex items-center justify-between gap-4 rounded-xl border px-4 py-3"
          style={{ backgroundColor: "var(--surface-2)", borderColor: "var(--border-subtle)" }}
        >
          <div>
            <div className="font-medium">Launch quietly when logging in</div>
            <div className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>
              Starts in the system tray ready for your dictation shortcut
            </div>
          </div>
          <SquishSwitch
            checked={settings.launchAtLogin}
            onChange={(checked) => void onUpdateSettings({ launchAtLogin: checked })}
            ariaLabel="Toggle launch at login"
          />
        </div>
      </section>

      {/* Collapsible Latency Diagnostics */}
      <section
        className="vaani-glass rounded-2xl border p-4 text-xs"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <button
          type="button"
          onClick={() => setShowDiagnostics((v) => !v)}
          className="flex w-full cursor-pointer items-center justify-between rounded-lg px-1 py-0.5 font-medium [transition:color_150ms_ease] hover:text-[var(--accent)]"
        >
          <span className="inline-flex items-center gap-2">
            <Activity className="h-4 w-4" strokeWidth={1.5} style={{ color: "var(--muted)" }} />
            Latency &amp; pipeline diagnostics
          </span>
          {showDiagnostics ? (
            <ChevronUp className="h-4 w-4" strokeWidth={1.5} style={{ color: "var(--muted)" }} />
          ) : (
            <ChevronDown className="h-4 w-4" strokeWidth={1.5} style={{ color: "var(--muted)" }} />
          )}
        </button>

        {showDiagnostics && (
          <div className="mt-3 space-y-2 border-t pt-3" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="grid gap-2.5 sm:grid-cols-4">
              <div className="rounded-lg border px-3 py-2" style={{ borderColor: "var(--border-subtle)" }}>
                <span className="block" style={{ color: "var(--muted)" }}>Speech / Transform</span>
                <span className="font-mono-key font-medium tabular-nums">
                  {session.telemetrySummary.latest
                    ? `${session.telemetrySummary.latest.sttMs} / ${session.telemetrySummary.latest.transformMs} ms`
                    : "—"}
                </span>
              </div>
              <div className="rounded-lg border px-3 py-2" style={{ borderColor: "var(--border-subtle)" }}>
                <span className="block" style={{ color: "var(--muted)" }}>Paste / Total</span>
                <span className="font-mono-key font-medium tabular-nums">
                  {session.telemetrySummary.latest
                    ? `${session.telemetrySummary.latest.pasteMs} / ${session.telemetrySummary.latest.endToEndMs} ms`
                    : "—"}
                </span>
              </div>
              <div className="rounded-lg border px-3 py-2" style={{ borderColor: "var(--border-subtle)" }}>
                <span className="block" style={{ color: "var(--muted)" }}>Rolling average</span>
                <span className="font-mono-key font-medium tabular-nums">
                  {session.telemetrySummary.avgTotalMs} ms
                </span>
              </div>
              <div className="rounded-lg border px-3 py-2" style={{ borderColor: "var(--border-subtle)" }}>
                <span className="block" style={{ color: "var(--muted)" }}>Within {LATENCY_TARGET_MS} ms</span>
                <span className="font-mono-key font-medium tabular-nums">
                  {session.telemetrySummary.targetHitRatePct}%
                </span>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
