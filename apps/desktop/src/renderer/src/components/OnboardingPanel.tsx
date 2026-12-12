import { useState } from "react";
import { motion } from "motion/react";
import {
  ExternalLink,
  KeyRound,
  Mic,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { StatusMark } from "./react-bits/StatusMark.js";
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
      className="mx-auto mb-6 max-w-3xl space-y-5 rounded-2xl border p-6"
      style={{
        backgroundColor: "var(--surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <VaaniLogo size={40} animateDraw />
          <div>
            <h2 className="font-display text-lg font-semibold tracking-tight">
              Set up Vaani
            </h2>
            <p className="text-xs" style={{ color: "var(--muted)" }}>
              Verify microphone and hotkey access so dictation works in every app
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="xs" onClick={() => void onRefreshReadiness()}>
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} /> Re-check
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
          className="space-y-2.5 rounded-xl border p-4 text-xs"
          style={{
            backgroundColor: "var(--surface-2)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex items-center justify-between font-medium">
            <span>Microphone access</span>
            <StatusMark
              status={checkingMic ? "running" : micGranted ? "done" : micDenied ? "failed" : "pending"}
              size={16}
              fontSize={11}
              doneColor="var(--accent-2)"
              errorColor="var(--danger)"
              label={checkingMic ? "Checking" : micGranted ? "Ready" : micDenied ? "Blocked" : "Check"}
            />
          </div>
          <p className="text-xs" style={{ color: "var(--muted)" }}>
            Listens only while your hotkey is active.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="xs"
              disabled={checkingMic}
              onClick={() => void handleCheckMicrophone()}
            >
              <Mic className="h-3.5 w-3.5" strokeWidth={1.5} /> {checkingMic ? "Checking mic" : "Test mic"}
            </Button>
            {micDenied && (
              <Button
                variant="outline"
                size="xs"
                onClick={() => void window.flowApi.openOsPrivacySettings("microphone")}
              >
                OS settings <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Button>
            )}
          </div>
          {micCheckNote && (
            <p className="text-xs" style={{ color: "var(--muted)" }}>
              {micCheckNote}
            </p>
          )}
        </div>

        <div
          className="space-y-2.5 rounded-xl border p-4 text-xs"
          style={{
            backgroundColor: "var(--surface-2)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex items-center justify-between font-medium">
            <span>Cursor paste &amp; hotkey</span>
            <StatusMark
              status={
                readiness && !readiness.accessibilityRequired && readiness.hotkeyReady
                  ? "done"
                  : "pending"
              }
              size={16}
              fontSize={11}
              doneColor="var(--accent-2)"
              label={
                readiness && !readiness.accessibilityRequired && readiness.hotkeyReady
                  ? "Ready"
                  : "Allow access"
              }
            />
          </div>
          <p className="text-xs" style={{ color: "var(--muted)" }}>
            Reads your global shortcut and types clean text at your cursor.
          </p>
          {readiness?.accessibilityRequired && (
            <Button
              variant="outline"
              size="xs"
              onClick={() => void window.flowApi.openOsPrivacySettings("accessibility")}
            >
              Grant accessibility <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Button>
          )}
        </div>
      </div>

      {readiness && (!readiness.hasSpeechKey || !readiness.hasTransformKey) && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs"
          style={{
            backgroundColor: "var(--surface-2)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div>
            <div className="font-medium">Import API keys (.env)</div>
            <p className="text-xs" style={{ color: "var(--muted)" }}>
              Choose a <code className="font-mono-key">.env</code> file to encrypt keys directly in your OS keychain
            </p>
          </div>
          <Button
            variant="outline"
            size="xs"
            disabled={importingKeys}
            onClick={() => void handleImportKeys()}
          >
            <KeyRound className="h-3.5 w-3.5" strokeWidth={1.5} />
            {importingKeys ? "Importing" : "Import .env keys"}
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
          Start dictating
        </Button>
      </div>
    </motion.section>
  );
}
