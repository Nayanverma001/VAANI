import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Mic,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  SAME_AS_SPOKEN_CODE,
  SUPPORTED_LANGUAGES,
  findLanguageByCode,
  type AppSettings,
  type OutputScript,
} from "@flow/core";
import {
  SUPPORTED_HOTKEY_OPTIONS,
  type OsReadinessStatus,
} from "../../../shared/ipc.js";
import { classifyMicrophoneError } from "../audio/retry-queue.js";

interface OnboardingPanelProps {
  settings: AppSettings;
  readiness: OsReadinessStatus | null;
  onRefreshReadiness: () => Promise<void>;
  onUpdateSettings: (patch: Partial<AppSettings>, feedback?: string) => Promise<void>;
  onComplete: () => Promise<void>;
  onDismiss?: () => void;
}

export function OnboardingPanel({
  settings,
  readiness,
  onRefreshReadiness,
  onUpdateSettings,
  onComplete,
  onDismiss,
}: OnboardingPanelProps) {
  const [micCheckNote, setMicCheckNote] = useState<string>("");
  const [checkingMic, setCheckingMic] = useState(false);

  const selectedLang = findLanguageByCode(settings.outputLanguage);
  const canUseRoman =
    settings.outputLanguage === SAME_AS_SPOKEN_CODE ||
    Boolean(selectedLang?.supportsRomanScript);

  async function handleCheckMicrophone() {
    setCheckingMic(true);
    setMicCheckNote("");
    try {
      await window.flowApi.requestMicPermission();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      for (const track of stream.getTracks()) {
        track.stop();
      }
      setMicCheckNote("Microphone access confirmed and ready.");
      await onRefreshReadiness();
    } catch (error) {
      setMicCheckNote(classifyMicrophoneError(error));
    } finally {
      setCheckingMic(false);
    }
  }

  const micGranted = readiness?.micPermission === "granted";
  const micDenied = readiness?.micPermission === "denied";

  return (
    <section
      className="space-y-4 rounded-2xl border p-5"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--accent)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4" style={{ color: "var(--accent)" }} />
          <h2 className="text-sm font-semibold">
            Welcome to Flow — First-Run Setup & OS Readiness
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void onRefreshReadiness()}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <RefreshCw className="h-3 w-3" /> Re-check OS
          </button>
          {settings.onboardingCompleted && onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="rounded-lg border px-2.5 py-1 text-[11px] font-medium"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              Close
            </button>
          )}
        </div>
      </div>

      {/* Step 1: Permissions & Key Status */}
      <div className="grid gap-2.5 sm:grid-cols-3">
        <div
          className="space-y-2 rounded-xl border p-3 text-xs"
          style={{
            backgroundColor: "var(--bg-subtle)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex items-center justify-between gap-2 font-semibold">
            <span>1. Microphone</span>
            {micGranted ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-500">
                <CheckCircle2 className="h-3.5 w-3.5" /> Granted
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] text-amber-500">
                <AlertCircle className="h-3.5 w-3.5" />{" "}
                {micDenied ? "Denied" : "Check needed"}
              </span>
            )}
          </div>
          <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
            Required only while holding your hotkey to capture speech.
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={checkingMic}
              onClick={() => void handleCheckMicrophone()}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <Mic className="h-3 w-3" /> {checkingMic ? "Checking..." : "Test Mic Access"}
            </button>
            {micDenied && (
              <button
                type="button"
                onClick={() => void window.flowApi.openOsPrivacySettings("microphone")}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                Open OS Settings <ExternalLink className="h-3 w-3" />
              </button>
            )}
          </div>
          {micCheckNote && (
            <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
              {micCheckNote}
            </p>
          )}
        </div>

        <div
          className="space-y-2 rounded-xl border p-3 text-xs"
          style={{
            backgroundColor: "var(--bg-subtle)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex items-center justify-between gap-2 font-semibold">
            <span>2. Accessibility & Paste</span>
            {readiness && !readiness.accessibilityRequired && readiness.hotkeyReady ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-500">
                <CheckCircle2 className="h-3.5 w-3.5" /> Ready
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] text-amber-500">
                <AlertCircle className="h-3.5 w-3.5" /> Action needed
              </span>
            )}
          </div>
          <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
            Lets Flow detect your global hotkey and paste translated text into any active app.
          </p>
          {readiness?.accessibilityRequired && (
            <button
              type="button"
              onClick={() => void window.flowApi.openOsPrivacySettings("accessibility")}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              Grant Accessibility <ExternalLink className="h-3 w-3" />
            </button>
          )}
        </div>

        <div
          className="space-y-2 rounded-xl border p-3 text-xs"
          style={{
            backgroundColor: "var(--bg-subtle)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex items-center justify-between gap-2 font-semibold">
            <span>3. Speech Providers</span>
            {readiness?.hasSpeechKey ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-500">
                <CheckCircle2 className="h-3.5 w-3.5" /> Connected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] text-amber-500">
                <AlertCircle className="h-3.5 w-3.5" /> Add key below
              </span>
            )}
          </div>
          <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
            {readiness?.hasSpeechKey
              ? "API keys loaded safely (Keychain or .env)."
              : "Paste at least one Sarvam or Groq API key in Settings below."}
          </p>
        </div>
      </div>

      {/* Step 2: Language, Hotkey, & Launch at Login */}
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block space-y-1">
          <span className="text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
            Default output language
          </span>
          <select
            value={settings.outputLanguage}
            onChange={(e) => void onUpdateSettings({ outputLanguage: e.target.value })}
            className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <option value={SAME_AS_SPOKEN_CODE}>Same as spoken</option>
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
            Script
          </span>
          <select
            disabled={!canUseRoman}
            value={settings.outputScript}
            onChange={(e) =>
              void onUpdateSettings({ outputScript: e.target.value as OutputScript })
            }
            className="w-full rounded-xl border px-3 py-2 text-xs outline-none disabled:opacity-50"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <option value="native">Native script</option>
            <option value="roman">Roman (Hinglish / Tanglish)</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
            Global hotkey
          </span>
          <select
            value={settings.hotkey}
            onChange={(e) => void onUpdateSettings({ hotkey: e.target.value })}
            className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            {SUPPORTED_HOTKEY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Step 3: Guided test & Privacy */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs"
        style={{
          backgroundColor: "var(--bg-subtle)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 font-medium">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            <span>
              Your API keys stay in OS encrypted storage. Audio is never saved after transcription.
            </span>
          </div>
          <label className="flex items-center gap-2 text-[11px]" style={{ color: "var(--text-muted)" }}>
            <input
              type="checkbox"
              checked={settings.launchAtLogin}
              onChange={(e) =>
                void onUpdateSettings({ launchAtLogin: e.target.checked })
              }
            />
            <span>
              Start Flow quietly in the tray when logging into{" "}
              {readiness?.platform === "darwin" ? "macOS" : "Windows"}
              {readiness && !readiness.isPackaged ? " (active in packaged app)" : ""}
            </span>
          </label>
        </div>

        <button
          type="button"
          onClick={() => void onComplete()}
          className="rounded-xl px-3.5 py-2 text-xs font-medium text-white"
          style={{ backgroundColor: "var(--accent)" }}
        >
          Finish Setup & Try Speaking
        </button>
      </div>
    </section>
  );
}
