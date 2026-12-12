import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Mic,
  Play,
  RotateCw,
  Square,
  Undo2,
  WifiOff,
} from "lucide-react";
import {
  SAME_AS_SPOKEN_CODE,
  SUPPORTED_LANGUAGES,
  findLanguageByCode,
  type AppSettings,
  type CorrectionLevel,
  type CustomStyle,
  type OutputScript,
  type WritingStyle,
} from "@flow/core";
import type { HotkeyStatus } from "../../../../shared/ipc.js";
import { SPRING_SNAPPY } from "../../design/motion.js";
import type { DictationSession } from "../../hooks/useDictationSession.js";
import { VoiceOrb3D } from "../VoiceOrb3D.js";
import { Button } from "../ui/button.js";

interface HomeViewProps {
  settings: AppSettings;
  hotkeyStatus: HotkeyStatus;
  customStyles: CustomStyle[];
  session: DictationSession;
  onUpdateSettings: (patch: Partial<AppSettings>, feedback?: string) => Promise<void>;
  onOpenSettings: () => void;
}

const STYLES: Array<{ value: WritingStyle; label: string }> = [
  { value: "casual", label: "Casual" },
  { value: "formal", label: "Formal" },
  { value: "professional", label: "Pro" },
  { value: "exact", label: "Exact" },
];

const CORRECTIONS: Array<{ value: CorrectionLevel; label: string }> = [
  { value: "raw", label: "Raw" },
  { value: "light", label: "Light" },
  { value: "polished", label: "Polished" },
];

function formatHotkeyLabel(hotkey: string): string {
  if (hotkey === "RightAlt") return "Right Alt";
  if (hotkey === "AnyAlt") return "Left or Right Alt";
  if (hotkey === "LeftAlt") return "Left Alt";
  if (hotkey === "RightCtrl") return "Right Ctrl";
  return hotkey;
}

export function HomeView({
  settings,
  hotkeyStatus,
  customStyles,
  session,
  onUpdateSettings,
  onOpenSettings,
}: HomeViewProps) {
  const [tryBoxText, setTryBoxText] = useState("");
  const [copied, setCopied] = useState(false);

  const selectedLanguage = findLanguageByCode(settings.outputLanguage);
  const canUseRomanScript =
    settings.outputLanguage === SAME_AS_SPOKEN_CODE ||
    Boolean(selectedLanguage?.supportsRomanScript);
  const activeCustomStyle = settings.activeCustomStyleId
    ? customStyles.find((s) => s.id === settings.activeCustomStyleId)
    : undefined;

  const hotkeyDisplay = formatHotkeyLabel(settings.hotkey);

  async function handleCopyFinal() {
    if (!session.pipelineOutput?.finalText) return;
    await navigator.clipboard.writeText(session.pipelineOutput.finalText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center space-y-7 pt-2 pb-10">
      {/* Offline or hotkey notice if needed */}
      {(!session.isOnline || session.queuedClips.length > 0 || hotkeyStatus.error) && (
        <div
          className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex items-center gap-2">
            {!session.isOnline ? (
              <WifiOff className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
            ) : (
              <AlertCircle className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
            )}
            <span>
              {hotkeyStatus.error
                ? hotkeyStatus.error
                : !session.isOnline
                  ? "Offline — audio recordings are queued safely until reconnected."
                  : `${session.queuedClips.length} queued recording${session.queuedClips.length === 1 ? "" : "s"} waiting to retry.`}
            </span>
          </div>
          {session.queuedClips.length > 0 && session.isOnline && (
            <Button
              size="xs"
              onClick={() => void session.retryAllQueued()}
              disabled={session.isProcessing}
            >
              <RotateCw className="h-3 w-3" /> Retry Queued
            </Button>
          )}
        </div>
      )}

      {/* Hero Center Stage: 3D Voice Instrument Orb */}
      <div className="flex flex-col items-center space-y-3 text-center">
        <VoiceOrb3D
          state={session.orbState}
          audioLevel={session.audioLevel}
          lowPower={settings.lowPowerVisuals}
          onClick={() => void session.toggleRecording()}
          size={232}
        />

        <div className="space-y-1.5">
          <div className="flex items-center justify-center gap-2">
            {session.isRecording ? (
              <motion.span
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={SPRING_SNAPPY}
                className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium"
                style={{
                  backgroundColor: "var(--accent-2-soft)",
                  borderColor: "var(--accent-2)",
                  color: "var(--text)",
                }}
              >
                <span
                  className="h-2 w-2 animate-pulse rounded-full"
                  style={{ backgroundColor: "var(--accent-2)" }}
                />
                Listening...{" "}
                <span className="font-mono-key">
                  {(session.elapsedMs / 1000).toFixed(1)}s
                </span>
              </motion.span>
            ) : session.isProcessing ? (
              <span
                className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium"
                style={{
                  backgroundColor: "var(--accent-soft)",
                  borderColor: "var(--accent)",
                }}
              >
                Writing your message...
              </span>
            ) : (
              <button
                type="button"
                onClick={() => void session.toggleRecording()}
                className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs transition hover:opacity-90"
                style={{
                  backgroundColor: "var(--surface)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <Mic className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
                <span>
                  {settings.hotkeyMode === "hold" ? "Hold" : "Tap"}{" "}
                  <kbd
                    className="font-mono-key mx-0.5 rounded px-1.5 py-0.5 text-[11px]"
                    style={{ backgroundColor: "var(--surface-2)" }}
                  >
                    {hotkeyDisplay}
                  </kbd>{" "}
                  and speak
                </span>
              </button>
            )}
          </div>

          <p className="text-xs" style={{ color: "var(--muted)" }}>
            Speak in any language — typed right where your cursor is
          </p>
        </div>
      </div>

      {/* Compact Language & Script Flow Strip */}
      <div
        className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span style={{ color: "var(--muted)" }}>Speak in</span>
          <span
            className="rounded-lg px-2.5 py-1 font-medium"
            style={{ backgroundColor: "var(--surface-2)" }}
          >
            Auto-detect
          </span>
          <ArrowRight className="h-3.5 w-3.5" style={{ color: "var(--muted)" }} />
          <span style={{ color: "var(--muted)" }}>Type in</span>
          <select
            aria-label="Output language"
            value={settings.outputLanguage}
            onChange={(e) =>
              void onUpdateSettings({ outputLanguage: e.target.value })
            }
            className="rounded-lg border px-2.5 py-1 text-xs font-medium outline-none"
            style={{
              backgroundColor: "var(--surface-2)",
              borderColor: "var(--border-subtle)",
              color: "var(--text)",
            }}
          >
            <option value={SAME_AS_SPOKEN_CODE}>Same as spoken</option>
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.name} ({lang.nativeName})
              </option>
            ))}
          </select>
        </div>

        {/* Native vs Roman Segmented Pill */}
        <div
          className="inline-flex rounded-xl border p-0.5 text-xs"
          style={{
            backgroundColor: "var(--surface-2)",
            borderColor: "var(--border-subtle)",
          }}
        >
          {(["native", "roman"] as OutputScript[]).map((mode) => {
            const disabled = !canUseRomanScript && mode === "roman";
            const active = settings.outputScript === mode;
            return (
              <button
                key={mode}
                type="button"
                disabled={disabled}
                onClick={() => void onUpdateSettings({ outputScript: mode })}
                className="rounded-lg px-2.5 py-1 font-medium capitalize transition disabled:opacity-35"
                style={{
                  backgroundColor: active ? "var(--surface)" : "transparent",
                  color: active ? "var(--text)" : "var(--muted)",
                }}
              >
                {mode === "roman" ? "Roman / Hinglish" : "Native Script"}
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Tone & Correction Segmented Controls */}
      <div className="flex w-full flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1" style={{ color: "var(--muted)" }}>
            Tone
          </span>
          {STYLES.map((item) => {
            const active = !activeCustomStyle && settings.writingStyle === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() =>
                  void onUpdateSettings({
                    writingStyle: item.value,
                    activeCustomStyleId: undefined,
                  })
                }
                className="rounded-full border px-3 py-1 font-medium transition"
                style={{
                  backgroundColor: active ? "var(--accent-soft)" : "var(--surface)",
                  borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                  color: active ? "var(--text)" : "var(--muted)",
                }}
              >
                {item.label}
              </button>
            );
          })}
          {activeCustomStyle && (
            <span
              className="rounded-full border px-3 py-1 font-medium"
              style={{
                backgroundColor: "var(--accent-soft)",
                borderColor: "var(--accent)",
              }}
            >
              Custom: {activeCustomStyle.name}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="mr-1" style={{ color: "var(--muted)" }}>
            Cleanup
          </span>
          {CORRECTIONS.map((item) => {
            const active = settings.correctionLevel === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() =>
                  void onUpdateSettings({ correctionLevel: item.value })
                }
                className="rounded-full border px-2.5 py-1 font-medium transition"
                style={{
                  backgroundColor: active ? "var(--surface-2)" : "var(--surface)",
                  borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                  color: active ? "var(--text)" : "var(--muted)",
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Calm Try-It-Here Box */}
      <div className="w-full space-y-2">
        <div className="flex items-center justify-between text-xs" style={{ color: "var(--muted)" }}>
          <span>Try it here — click inside and hold {hotkeyDisplay}</span>
          <button
            type="button"
            onClick={onOpenSettings}
            className="underline-offset-2 hover:underline"
          >
            Change hotkey
          </button>
        </div>
        <textarea
          data-flow-try-box="true"
          value={tryBoxText}
          onChange={(e) => setTryBoxText(e.target.value)}
          rows={3}
          placeholder="Speak Hindi, Tamil, Marathi, or English while holding your hotkey..."
          className="w-full resize-none rounded-2xl border px-4 py-3 text-sm leading-relaxed outline-none transition focus:ring-2"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border-subtle)",
            color: "var(--text)",
          }}
        />
      </div>

      {/* Error Recovery / Last Result Toast */}
      <AnimatePresence>
        {(session.errorNote || session.pipelineOutput || session.statusNote) && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={SPRING_SNAPPY}
            className="w-full space-y-2.5 rounded-2xl border p-4 text-xs"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: session.errorNote
                ? "var(--danger)"
                : "var(--border-subtle)",
            }}
          >
            {session.errorNote ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span style={{ color: "var(--danger)" }}>{session.errorNote}</span>
                {session.capturedClip && (
                  <Button
                    size="xs"
                    disabled={session.isProcessing}
                    onClick={() => void session.retryLastClip()}
                  >
                    <RotateCw className="h-3 w-3" /> Retry Clip
                  </Button>
                )}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span style={{ color: "var(--muted)" }}>
                    {session.statusNote || "Ready"}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {session.capturedClip && (
                      <>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={session.togglePlayClip}
                        >
                          {session.isPlaying ? (
                            <>
                              <Square className="h-3 w-3 fill-current" /> Stop
                            </>
                          ) : (
                            <>
                              <Play className="h-3 w-3 fill-current" /> Play
                            </>
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          disabled={session.isProcessing}
                          onClick={() => void session.rerunLastClip()}
                        >
                          <RotateCw className="h-3 w-3" /> Re-run
                        </Button>
                      </>
                    )}
                    {session.pipelineOutput?.finalText && (
                      <Button variant="outline" size="xs" onClick={() => void handleCopyFinal()}>
                        {copied ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-500" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Copy
                          </>
                        )}
                      </Button>
                    )}
                    <Button variant="ghost" size="xs" onClick={() => void session.undoLast()}>
                      <Undo2 className="h-3 w-3" /> Undo Paste
                    </Button>
                  </div>
                </div>

                {session.pipelineOutput && (
                  <div className="grid gap-3 pt-1 sm:grid-cols-2">
                    <div
                      className="rounded-xl border px-3 py-2"
                      style={{
                        backgroundColor: "var(--surface-2)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      <span className="block text-[10px] uppercase tracking-wide" style={{ color: "var(--muted)" }}>
                        Heard
                      </span>
                      <p className="mt-0.5 select-text text-xs opacity-90">
                        {session.pipelineOutput.rawTranscript || "—"}
                      </p>
                    </div>
                    <div
                      className="rounded-xl border px-3 py-2"
                      style={{
                        backgroundColor: "var(--surface-2)",
                        borderColor: "var(--accent)",
                      }}
                    >
                      <span className="block text-[10px] uppercase tracking-wide" style={{ color: "var(--accent)" }}>
                        Written
                      </span>
                      <p className="mt-0.5 select-text text-xs font-medium">
                        {session.pipelineOutput.finalText || "—"}
                      </p>
                    </div>
                  </div>
                )}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
