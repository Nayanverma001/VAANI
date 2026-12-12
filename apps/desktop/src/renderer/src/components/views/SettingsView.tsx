import { useState } from "react";
import {
  Activity,
  ChevronDown,
  ChevronUp,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import type {
  AppSettings,
  HotkeyMode,
  ProviderPreference,
  ThemeMode,
} from "@flow/core";
import {
  SUPPORTED_HOTKEY_OPTIONS,
  type OsReadinessStatus,
} from "../../../../shared/ipc.js";
import { LATENCY_TARGET_MS } from "../../audio/retry-queue.js";
import type { DictationSession } from "../../hooks/useDictationSession.js";
import { RubberSegment } from "../react-bits/RubberSegment.js";
import { SquishSwitch } from "../react-bits/SquishSwitch.js";
import { StatusMark } from "../react-bits/StatusMark.js";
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
          <label className="block space-y-1.5">
            <span className="text-xs" style={{ color: "var(--muted)" }}>
              Global dictation key
            </span>
            <select
              value={settings.hotkey}
              onChange={(e) =>
                void onUpdateSettings({ hotkey: e.target.value }, "Hotkey updated.")
              }
              className="w-full rounded-lg border px-3 py-2 text-xs font-medium outline-none focus:border-[var(--accent)]"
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

        <label className="block space-y-1.5">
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
          <select
            value={settings.micDeviceId}
            onChange={(e) =>
              void onUpdateSettings({ micDeviceId: e.target.value }, "Microphone updated.")
            }
            className="w-full rounded-lg border px-3 py-2 text-xs font-medium outline-none focus:border-[var(--accent)]"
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
            <span className="block text-xs" style={{ color: "var(--accent)" }}>
              No microphone detected — plug one in or allow mic access in OS Privacy Settings
            </span>
          )}
        </label>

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
        className="vaani-glass space-y-4 rounded-2xl border p-5"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <h2 className="font-display text-[17px] font-normal tracking-wider">Appearance and comfort</h2>

        <div className="space-y-1.5">
          <span className="block text-xs" style={{ color: "var(--muted)" }}>
            Theme
          </span>
          <RubberSegment
            size="md"
            className="w-full"
            aria-label="Theme"
            value={settings.theme}
            onChange={(mode) => void onUpdateSettings({ theme: mode as ThemeMode })}
            items={[
              { value: "dark", label: "Obsidian Dark" },
              { value: "light", label: "Slate Light" },
              { value: "system", label: "Follow OS" },
            ]}
          />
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
