import { useState } from "react";
import { motion } from "motion/react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Mic,
  RefreshCw,
  ShieldCheck,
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
import { SPRING_SMOOTH } from "../design/motion.js";
import { VaaniLogo } from "./VaaniLogo.js";
import { Button } from "./ui/button.js";

interface OnboardingPanelProps {
  settings: AppSettings;
  readiness: OsReadinessStatus | null;
  onRefreshReadiness: () => Promise<void>;
  onUpdateSettings: (patch: Partial<AppSettings>, feedback?: string) => Promise<void>;
  onImportEnvFile: () => Promise<void>;
  onComplete: () => Promise<void>;
  onDismiss?: () => void;
}

export function OnboardingPanel({
  settings,
  readiness,
  onRefreshReadiness,
  onUpdateSettings,
  onImportEnvFile,
  onComplete,
  onDismiss,
}: OnboardingPanelProps) {
  const [micCheckNote, setMicCheckNote] = useState<string>("");
  const [checkingMic, setCheckingMic] = useState(false);
  const [importingKeys, setImportingKeys] = useState(false);

  async function handleImportKeys() {
    setImportingKeys(true);
    try {
      await onImportEnvFile();
    } finally {
      setImportingKeys(false);
    }
  }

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
      setMicCheckNote("Microphone is working cleanly.");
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
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING_SMOOTH}
      className="mx-auto mb-6 max-w-2xl space-y-5 rounded-2xl border p-6"
      style={{
        backgroundColor: "var(--surface)",
        borderColor: "var(--accent)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <VaaniLogo size={44} animateDraw />
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight">
              Welcome to Vaani
            </h2>
            <p className="text-xs" style={{ color: "var(--muted)" }}>
              Two quick checks so dictation works in every app right away.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="xs" onClick={() => void onRefreshReadiness()}>
            <RefreshCw className="h-3 w-3" /> Re-check
          </Button>
          {settings.onboardingCompleted && onDismiss && (
            <Button variant="ghost" size="xs" onClick={onDismiss}>
              Close
            </Button>
          )}
        </div>
      </div>

      {/* Permissions row */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div
          className="space-y-2 rounded-xl border p-3.5 text-xs"
          style={{
            backgroundColor: "var(--surface-2)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex items-center justify-between font-semibold">
            <span>Microphone Access</span>
            {micGranted ? (
              <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: "var(--accent-2)" }}>
                <CheckCircle2 className="h-3.5 w-3.5" /> Ready
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: "var(--accent)" }}>
                <AlertCircle className="h-3.5 w-3.5" /> {micDenied ? "Blocked" : "Test needed"}
              </span>
            )}
          </div>
          <p className="text-[11px]" style={{ color: "var(--muted)" }}>
            Listens only while you hold your hotkey.
          </p>
          <div className="flex flex-wrap gap-1.5">
            <Button
              variant="outline"
              size="xs"
              disabled={checkingMic}
              onClick={() => void handleCheckMicrophone()}
            >
              <Mic className="h-3 w-3" /> {checkingMic ? "Testing..." : "Test Mic"}
            </Button>
            {micDenied && (
              <Button
                variant="outline"
                size="xs"
                onClick={() => void window.flowApi.openOsPrivacySettings("microphone")}
              >
                OS Settings <ExternalLink className="h-3 w-3" />
              </Button>
            )}
          </div>
          {micCheckNote && (
            <p className="text-[11px]" style={{ color: "var(--muted)" }}>
              {micCheckNote}
            </p>
          )}
        </div>

        <div
          className="space-y-2 rounded-xl border p-3.5 text-xs"
          style={{
            backgroundColor: "var(--surface-2)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex items-center justify-between font-semibold">
            <span>Cursor Typing & Hotkey</span>
            {readiness && !readiness.accessibilityRequired && readiness.hotkeyReady ? (
              <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: "var(--accent-2)" }}>
                <CheckCircle2 className="h-3.5 w-3.5" /> Ready
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: "var(--accent)" }}>
                <AlertCircle className="h-3.5 w-3.5" /> Allow access
              </span>
            )}
          </div>
          <p className="text-[11px]" style={{ color: "var(--muted)" }}>
            Allows Vaani to hear your Alt shortcut and paste directly at your cursor.
          </p>
          {readiness?.accessibilityRequired && (
            <Button
              variant="outline"
              size="xs"
              onClick={() => void window.flowApi.openOsPrivacySettings("accessibility")}
            >
              Grant Accessibility <ExternalLink className="h-3 w-3" />
            </Button>
          )}
        </div>
      </div>

      {readiness && (!readiness.hasSpeechKey || !readiness.hasTransformKey) && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs"
          style={{
            backgroundColor: "var(--surface-2)",
            borderColor: "var(--accent)",
          }}
        >
          <div>
            <div className="font-semibold">Import API Keys (.env)</div>
            <p className="text-[11px]" style={{ color: "var(--muted)" }}>
              Choose a <code className="font-mono-key">.env</code> file to encrypt keys in your OS keychain without storing plaintext files.
            </p>
          </div>
          <Button
            variant="outline"
            size="xs"
            disabled={importingKeys}
            onClick={() => void handleImportKeys()}
          >
            <KeyRound className="h-3 w-3" />
            {importingKeys ? "Importing..." : "Import .env Keys"}
          </Button>
        </div>
      )}

      {/* Quick setup controls */}
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block space-y-1">
          <span className="text-[11px]" style={{ color: "var(--muted)" }}>
            Type output in
          </span>
          <select
            value={settings.outputLanguage}
            onChange={(e) => void onUpdateSettings({ outputLanguage: e.target.value })}
            className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
            style={{
              backgroundColor: "var(--surface-2)",
              borderColor: "var(--border-subtle)",
              color: "var(--text)",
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
          <span className="text-[11px]" style={{ color: "var(--muted)" }}>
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
              backgroundColor: "var(--surface-2)",
              borderColor: "var(--border-subtle)",
              color: "var(--text)",
            }}
          >
            <option value="native">Native script</option>
            <option value="roman">Roman (Hinglish)</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-[11px]" style={{ color: "var(--muted)" }}>
            Speak shortcut
          </span>
          <select
            value={settings.hotkey}
            onChange={(e) => void onUpdateSettings({ hotkey: e.target.value })}
            className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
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
      </div>

      {/* Footer finish bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs"
        style={{
          backgroundColor: "var(--surface-2)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0" style={{ color: "var(--accent-2)" }} />
          <span className="text-[11px]" style={{ color: "var(--muted)" }}>
            Audio is never kept on disk after your text is typed.
          </span>
        </div>

        <Button size="sm" onClick={() => void onComplete()}>
          Start Using Vaani
        </Button>
      </div>
    </motion.section>
  );
}
