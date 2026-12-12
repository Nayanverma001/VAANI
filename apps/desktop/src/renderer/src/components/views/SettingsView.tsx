import { useState } from "react";
import {
  Activity,
  ChevronDown,
  ChevronUp,
  KeyRound,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type {
  AppSettings,
  ProviderPreference,
  ThemeMode,
} from "@flow/core";
import {
  SUPPORTED_HOTKEY_OPTIONS,
  type OsReadinessStatus,
} from "../../../../shared/ipc.js";
import { LATENCY_TARGET_MS } from "../../audio/retry-queue.js";
import type { DictationSession } from "../../hooks/useDictationSession.js";
import { Button } from "../ui/button.js";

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

  async function handleImportKeysClick() {
    setImportingKeys(true);
    try {
      await onImportEnvFile();
    } finally {
      setImportingKeys(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Settings</h1>
          <p className="text-xs" style={{ color: "var(--muted)" }}>
            Configure your shortcut, microphone, visuals, and privacy preferences.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onOpenSetupGuide}>
            <Sparkles className="h-3.5 w-3.5" /> Setup Guide
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void onResetDefaults()}>
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
        </div>
      </div>

      {/* Shortcut & Voice Input */}
      <section
        className="space-y-4 rounded-2xl border p-5"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border-subtle)" }}
      >
        <h2 className="font-display text-sm font-semibold">Shortcut & Microphone</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs" style={{ color: "var(--muted)" }}>
              Global dictation key
            </span>
            <select
              value={settings.hotkey}
              onChange={(e) =>
                void onUpdateSettings({ hotkey: e.target.value }, "Hotkey updated.")
              }
              className="w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none"
              style={{
                backgroundColor: "var(--surface-2)",
                borderColor: "var(--border-subtle)",
                color: "var(--text)",
              }}
            >
              {SUPPORTED_HOTKEY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1.5">
            <span className="block text-xs" style={{ color: "var(--muted)" }}>
              Press behavior
            </span>
            <div
              className="grid grid-cols-2 rounded-xl border p-0.5 text-xs"
              style={{
                backgroundColor: "var(--surface-2)",
                borderColor: "var(--border-subtle)",
              }}
            >
              {(["hold", "toggle"] as const).map((mode) => {
                const active = settings.hotkeyMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => void onUpdateSettings({ hotkeyMode: mode })}
                    className="rounded-lg py-1.5 font-medium capitalize transition"
                    style={{
                      backgroundColor: active ? "var(--surface)" : "transparent",
                      color: active ? "var(--text)" : "var(--muted)",
                    }}
                  >
                    {mode === "hold" ? "Hold to speak" : "Tap to toggle"}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <label className="block space-y-1.5">
          <span className="flex items-center justify-between text-xs" style={{ color: "var(--muted)" }}>
            <span>Microphone input</span>
            <button
              type="button"
              onClick={() => void session.refreshDevices()}
              className="inline-flex items-center gap-1 hover:opacity-100"
            >
              <RefreshCw className="h-3 w-3" /> Refresh list
            </button>
          </span>
          <select
            value={settings.micDeviceId}
            onChange={(e) =>
              void onUpdateSettings({ micDeviceId: e.target.value }, "Microphone updated.")
            }
            className="w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none"
            style={{
              backgroundColor: "var(--surface-2)",
              borderColor: "var(--border-subtle)",
              color: "var(--text)",
            }}
          >
            <option value="default">System default microphone</option>
            {session.devices.map((mic) => (
              <option key={mic.deviceId} value={mic.deviceId}>
                {mic.label}
              </option>
            ))}
          </select>
          {session.devices.length === 0 && (
            <span className="block text-[11px]" style={{ color: "var(--accent)" }}>
              No microphone detected yet — plug one in or allow mic access in OS Privacy Settings.
            </span>
          )}
        </label>

        <div className="space-y-1.5">
          <span className="block text-xs" style={{ color: "var(--muted)" }}>
            Speech engine routing
          </span>
          <div className="grid gap-2 sm:grid-cols-3">
            {PROVIDER_ROUTES.map((route) => {
              const active = settings.providerPreference === route.value;
              return (
                <button
                  key={route.value}
                  type="button"
                  onClick={() =>
                    void onUpdateSettings({ providerPreference: route.value })
                  }
                  className="rounded-xl border p-3 text-left transition"
                  style={{
                    backgroundColor: active ? "var(--accent-soft)" : "var(--surface-2)",
                    borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                  }}
                >
                  <div className="text-xs font-semibold">{route.label}</div>
                  <div className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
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
        className="space-y-4 rounded-2xl border p-5"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border-subtle)" }}
      >
        <h2 className="font-display text-sm font-semibold">Appearance & Comfort</h2>

        <div className="space-y-1.5">
          <span className="block text-xs" style={{ color: "var(--muted)" }}>
            Theme
          </span>
          <div
            className="grid grid-cols-3 rounded-xl border p-0.5 text-xs"
            style={{
              backgroundColor: "var(--surface-2)",
              borderColor: "var(--border-subtle)",
            }}
          >
            {(
              [
                { value: "dark", label: "Warm Obsidian" },
                { value: "light", label: "Khadi Paper" },
                { value: "system", label: "Follow OS" },
              ] as Array<{ value: ThemeMode; label: string }>
            ).map((opt) => {
              const active = settings.theme === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => void onUpdateSettings({ theme: opt.value })}
                  className="rounded-lg py-1.5 font-medium transition"
                  style={{
                    backgroundColor: active ? "var(--surface)" : "transparent",
                    color: active ? "var(--text)" : "var(--muted)",
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5 text-xs">
          <label
            className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
            style={{ backgroundColor: "var(--surface-2)", borderColor: "var(--border-subtle)" }}
          >
            <div>
              <div className="font-medium">Show bottom floating indicator dock</div>
              <div className="text-[11px]" style={{ color: "var(--muted)" }}>
                Keeps a subtle click-to-speak capsule near the bottom of your screen like Wispr Flow.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.showFloatingDock}
              onChange={(e) =>
                void onUpdateSettings({ showFloatingDock: e.target.checked })
              }
            />
          </label>

          <label
            className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
            style={{ backgroundColor: "var(--surface-2)", borderColor: "var(--border-subtle)" }}
          >
            <div>
              <div className="font-medium">Low-power visuals</div>
              <div className="text-[11px]" style={{ color: "var(--muted)" }}>
                Swaps the 3D WebGL Voice Orb for a calm 2D animation to save battery.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.lowPowerVisuals}
              onChange={(e) =>
                void onUpdateSettings({ lowPowerVisuals: e.target.checked })
              }
            />
          </label>
        </div>
      </section>

      {/* Behavior & Privacy (zero raw API key inputs per design brief) */}
      <section
        className="space-y-3 rounded-2xl border p-5 text-xs"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border-subtle)" }}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold">Privacy & Startup</h2>
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px]"
            style={{
              backgroundColor: osReadiness?.hasSpeechKey
                ? "var(--accent-2-soft)"
                : "var(--danger-soft)",
              color: osReadiness?.hasSpeechKey ? "var(--accent-2)" : "var(--danger)",
            }}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {osReadiness?.hasSpeechKey
              ? "Encrypted credentials active"
              : "Import your .env keys file"}
          </span>
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
          style={{ backgroundColor: "var(--surface-2)", borderColor: "var(--border-subtle)" }}
        >
          <div>
            <div className="font-medium">OS Keychain API import</div>
            <div className="text-[11px]" style={{ color: "var(--muted)" }}>
              Load keys from a <code className="font-mono-key">.env</code> file into encrypted OS storage. Keys never render on screen.
            </div>
          </div>
          <Button
            variant="outline"
            size="xs"
            disabled={importingKeys}
            onClick={() => void handleImportKeysClick()}
          >
            <KeyRound className="h-3.5 w-3.5" />
            {importingKeys ? "Importing..." : "Import .env Keys"}
          </Button>
        </div>

        <label
          className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
          style={{ backgroundColor: "var(--surface-2)", borderColor: "var(--border-subtle)" }}
        >
          <div>
            <div className="font-medium">Auto-paste directly at cursor</div>
            <div className="text-[11px]" style={{ color: "var(--muted)" }}>
              Restores your previous clipboard right after typing (Undo anytime with Ctrl+Alt+Z).
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.autoPaste}
            onChange={(e) => void onUpdateSettings({ autoPaste: e.target.checked })}
          />
        </label>

        <label
          className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
          style={{ backgroundColor: "var(--surface-2)", borderColor: "var(--border-subtle)" }}
        >
          <div>
            <div className="font-medium">Save dictation history on this device</div>
            <div className="text-[11px]" style={{ color: "var(--muted)" }}>
              Audio recordings are never stored once transcription finishes.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.saveHistory}
            onChange={(e) => void onUpdateSettings({ saveHistory: e.target.checked })}
          />
        </label>

        <label
          className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
          style={{ backgroundColor: "var(--surface-2)", borderColor: "var(--border-subtle)" }}
        >
          <div>
            <div className="font-medium">Launch quietly when logging in</div>
            <div className="text-[11px]" style={{ color: "var(--muted)" }}>
              Starts in the system tray ready for your hotkey.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.launchAtLogin}
            onChange={(e) =>
              void onUpdateSettings({ launchAtLogin: e.target.checked })
            }
          />
        </label>
      </section>

      {/* Collapsible Latency Diagnostics */}
      <section
        className="rounded-2xl border p-4 text-xs"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border-subtle)" }}
      >
        <button
          type="button"
          onClick={() => setShowDiagnostics((v) => !v)}
          className="flex w-full items-center justify-between font-medium"
        >
          <span className="inline-flex items-center gap-2">
            <Activity className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
            Latency & Pipeline Diagnostics
          </span>
          {showDiagnostics ? (
            <ChevronUp className="h-4 w-4" style={{ color: "var(--muted)" }} />
          ) : (
            <ChevronDown className="h-4 w-4" style={{ color: "var(--muted)" }} />
          )}
        </button>

        {showDiagnostics && (
          <div className="mt-3 space-y-2 border-t pt-3" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="grid gap-2 sm:grid-cols-4">
              <div className="rounded-lg border px-2.5 py-1.5" style={{ borderColor: "var(--border-subtle)" }}>
                <span className="block opacity-70">Speech / Transform</span>
                <span className="font-mono-key font-semibold">
                  {session.telemetrySummary.latest
                    ? `${session.telemetrySummary.latest.sttMs} / ${session.telemetrySummary.latest.transformMs} ms`
                    : "—"}
                </span>
              </div>
              <div className="rounded-lg border px-2.5 py-1.5" style={{ borderColor: "var(--border-subtle)" }}>
                <span className="block opacity-70">Paste / Total</span>
                <span className="font-mono-key font-semibold">
                  {session.telemetrySummary.latest
                    ? `${session.telemetrySummary.latest.pasteMs} / ${session.telemetrySummary.latest.endToEndMs} ms`
                    : "—"}
                </span>
              </div>
              <div className="rounded-lg border px-2.5 py-1.5" style={{ borderColor: "var(--border-subtle)" }}>
                <span className="block opacity-70">Rolling Avg</span>
                <span className="font-mono-key font-semibold">
                  {session.telemetrySummary.avgTotalMs} ms
                </span>
              </div>
              <div className="rounded-lg border px-2.5 py-1.5" style={{ borderColor: "var(--border-subtle)" }}>
                <span className="block opacity-70">≤ {LATENCY_TARGET_MS} ms Hit</span>
                <span className="font-mono-key font-semibold">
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
