import { useMemo, useState } from "react";
import { motion } from "motion/react";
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
  type DictationHistoryEntry,
  type OutputScript,
  type WritingStyle,
} from "@flow/core";
import type { HotkeyStatus } from "../../../../shared/ipc.js";
import { formatHotkeyLabel } from "../../design/format.js";
import { SPRING_SNAPPY } from "../../design/motion.js";
import { useResolvedTheme } from "../../design/theme.js";
import type { DictationSession } from "../../hooks/useDictationSession.js";
import { ShapeWavesBanner } from "../ShapeWavesBanner.js";
import { VoiceOrb3D } from "../VoiceOrb3D.js";
import CountUp from "../react-bits/CountUp.js";
import { RubberSegment } from "../react-bits/RubberSegment.js";
import SpecularButton from "../react-bits/SpecularButton.js";
import { StatusMark } from "../react-bits/StatusMark.js";
import { Button } from "../ui/button.js";

interface HomeViewProps {
  settings: AppSettings;
  hotkeyStatus: HotkeyStatus;
  customStyles: CustomStyle[];
  session: DictationSession;
  history: DictationHistoryEntry[];
  dictionaryCount: number;
  rulesCount: number;
  onUpdateSettings: (patch: Partial<AppSettings>, feedback?: string) => Promise<void>;
  onOpenSettings: () => void;
  onOpenHistory: () => void;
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

export function HomeView({
  settings,
  hotkeyStatus,
  customStyles,
  session,
  history,
  dictionaryCount,
  rulesCount,
  onUpdateSettings,
  onOpenSettings,
  onOpenHistory,
}: HomeViewProps) {
  const resolvedTheme = useResolvedTheme();
  const [tryBoxText, setTryBoxText] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [waveIntroKey, setWaveIntroKey] = useState(0);

  const selectedLanguage = findLanguageByCode(settings.outputLanguage);
  const canUseRomanScript =
    settings.outputLanguage === SAME_AS_SPOKEN_CODE ||
    Boolean(selectedLanguage?.supportsRomanScript);
  const activeCustomStyle = settings.activeCustomStyleId
    ? customStyles.find((s) => s.id === settings.activeCustomStyleId)
    : undefined;

  const hotkeyDisplay = formatHotkeyLabel(settings.hotkey);

  const avgLatencyMs = useMemo(() => {
    const sample = history.slice(0, 12);
    if (sample.length === 0) return 0;
    const sum = sample.reduce((acc, item) => acc + item.totalMs, 0);
    return Math.round(sum / sample.length);
  }, [history]);

  const latestComparison = session.pipelineOutput
    ? {
        heard: session.pipelineOutput.rawTranscript,
        written: session.pipelineOutput.finalText,
        note: session.statusNote || "Latest dictation",
        latencyMs: history[0]?.totalMs,
        isLiveSession: true,
      }
    : history[0]
      ? {
          heard: history[0].rawTranscript,
          written: history[0].finalText,
          note: `Latest · ${history[0].outputLanguage.toUpperCase()} · ${history[0].writingStyle}`,
          latencyMs: history[0].totalMs,
          isLiveSession: false,
        }
      : null;

  async function copyText(text: string, key: string) {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1400);
  }

  const specularPalette =
    resolvedTheme === "dark"
      ? {
          tint: session.isRecording ? "#10b981" : "#27272a",
          textColor: "#fafafa",
          lineColor: session.isRecording ? "#6ee7b7" : "#34d399",
          baseColor: "#27272a",
        }
      : {
          tint: session.isRecording ? "#059669" : "#18181b",
          textColor: "#09090b",
          lineColor: "#059669",
          baseColor: "#d4d4d8",
        };

  return (
    <div className="mx-auto max-w-6xl space-y-5 pt-1">
      {/* Studio Header + Tabular Metrics */}
      <header
        className="flex flex-wrap items-end justify-between gap-4 border-b pb-3.5"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-xl font-semibold tracking-tight">
              Dictation studio
            </h1>
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
              style={{
                backgroundColor: session.isRecording
                  ? "var(--accent-2-soft)"
                  : "var(--surface)",
                borderColor: session.isRecording
                  ? "var(--accent-2)"
                  : "var(--border-subtle)",
                color: "var(--text)",
              }}
            >
              <StatusMark
                status={
                  hotkeyStatus.error || session.errorNote
                    ? "failed"
                    : session.isRecording || session.isProcessing
                      ? "running"
                      : "done"
                }
                color={session.isRecording ? "var(--accent-2)" : "var(--accent)"}
                doneColor="var(--accent)"
                errorColor="var(--danger)"
                size={12}
              />
              {session.isRecording
                ? "Listening"
                : session.isProcessing
                  ? "Formatting"
                  : hotkeyStatus.error
                    ? "Shortcut issue"
                    : "Ready"}
            </span>
          </div>
          <p className="text-xs" style={{ color: "var(--muted)" }}>
            Speak in any language — typed right where your cursor is
          </p>
        </div>

        <div className="flex items-center gap-6 text-right">
          <div>
            <div className="text-[11px]" style={{ color: "var(--muted)" }}>
              Dictations
            </div>
            <div className="font-mono-key text-base font-medium tabular-nums">
              <CountUp to={history.length} duration={0.8} trigger="load" />
            </div>
          </div>
          <div>
            <div className="text-[11px]" style={{ color: "var(--muted)" }}>
              Avg turn
            </div>
            <div className="font-mono-key text-base font-medium tabular-nums">
              {avgLatencyMs > 0 ? (
                <CountUp to={avgLatencyMs} suffix=" ms" duration={0.8} trigger="load" />
              ) : (
                "—"
              )}
            </div>
          </div>
          <div>
            <div className="text-[11px]" style={{ color: "var(--muted)" }}>
              Dictionary
            </div>
            <div className="font-mono-key text-base font-medium tabular-nums">
              <CountUp to={dictionaryCount} duration={0.8} trigger="load" />
            </div>
          </div>
          <div className="hidden sm:block">
            <div className="text-[11px]" style={{ color: "var(--muted)" }}>
              App rules
            </div>
            <div className="font-mono-key text-base font-medium tabular-nums">
              <CountUp to={rulesCount} duration={0.8} trigger="load" />
            </div>
          </div>
        </div>
      </header>

      {/* Offline or hotkey notice if needed */}
      {(!session.isOnline || session.queuedClips.length > 0 || hotkeyStatus.error) && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2 text-xs"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex items-center gap-2">
            {!session.isOnline ? (
              <WifiOff className="h-4 w-4" strokeWidth={1.5} style={{ color: "var(--accent)" }} />
            ) : (
              <AlertCircle className="h-4 w-4" strokeWidth={1.5} style={{ color: "var(--accent)" }} />
            )}
            <span>
              {hotkeyStatus.error
                ? hotkeyStatus.error
                : !session.isOnline
                  ? "Offline — audio recordings queued safely until reconnected"
                  : `${session.queuedClips.length} queued recording${session.queuedClips.length === 1 ? "" : "s"} waiting to retry`}
            </span>
          </div>
          {session.queuedClips.length > 0 && session.isOnline && (
            <Button
              size="xs"
              onClick={() => void session.retryAllQueued()}
              disabled={session.isProcessing}
            >
              <RotateCw className="h-3.5 w-3.5" strokeWidth={1.5} /> Retry queued
            </Button>
          )}
        </div>
      )}

      {/* Interactive Hero Stage: React Bits ShapeWaves with "Vaani" Glyph Cutout */}
      <section
        className="relative h-[250px] w-full overflow-hidden rounded-2xl border sm:h-[268px]"
        style={{
          backgroundColor: "var(--bg)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <ShapeWavesBanner
          theme={resolvedTheme}
          state={session.orbState}
          audioLevel={session.audioLevel}
          lowPower={settings.lowPowerVisuals}
          introKey={waveIntroKey}
        />

        <div className="pointer-events-none absolute inset-x-4 top-3 z-10 flex items-center justify-between text-[11px]">
          <span
            className="rounded-full border px-2.5 py-0.5 font-medium"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border-subtle)",
              color: "var(--text)",
            }}
          >
            {activeCustomStyle
              ? `Style · ${activeCustomStyle.name}`
              : `${settings.outputLanguage.toUpperCase()} · ${settings.writingStyle}`}
          </span>
          <span
            className="rounded-full border px-2.5 py-0.5"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border-subtle)",
              color: "var(--muted)",
            }}
          >
            Move cursor across field to splash
          </span>
        </div>

        <button
          type="button"
          onClick={() => setWaveIntroKey((k) => k + 1)}
          aria-label="Replay wave spawn animation"
          className="absolute right-3.5 bottom-3 z-10 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium [transition:border-color_150ms_ease,color_150ms_ease] hover:text-[var(--text)]"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border-subtle)",
            color: "var(--muted)",
          }}
        >
          <RotateCw className="h-3 w-3" strokeWidth={1.5} /> Ripple intro
        </button>
      </section>

      {/* Bottom Studio Workbench: Compact Acoustic Orb + Live Scratchpad & Output */}
      <div className="grid items-stretch gap-5 lg:grid-cols-12">
        {/* Compact Acoustic Voice Instrument Card */}
        <section
          className="flex flex-col justify-between space-y-4 rounded-2xl border p-5 lg:col-span-6"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="my-auto flex flex-wrap items-center gap-5">
            <VoiceOrb3D
              state={session.orbState}
              audioLevel={session.audioLevel}
              lowPower={settings.lowPowerVisuals}
              onClick={() => void session.toggleRecording()}
              size={140}
              backdrop="surface"
            />

            <div className="min-w-[220px] flex-1 space-y-3">
              <div>
                {session.isRecording ? (
                  <SpecularButton
                    size="sm"
                    radius={12}
                    tint={specularPalette.tint}
                    tintOpacity={0.18}
                    textColor={specularPalette.textColor}
                    lineColor={specularPalette.lineColor}
                    baseColor={specularPalette.baseColor}
                    intensity={1}
                    idleIntensity={0.45}
                    glow={0.55}
                    autoAnimate={true}
                    onClick={() => void session.toggleRecording()}
                  >
                    <Square className="h-3 w-3 fill-current" style={{ color: "var(--accent-2)" }} />
                    <span>Stop listening</span>
                    <span className="font-mono-key text-xs tabular-nums">
                      {(session.elapsedMs / 1000).toFixed(1)}s
                    </span>
                  </SpecularButton>
                ) : session.isProcessing ? (
                  <motion.div
                    initial={{ opacity: 0.9 }}
                    animate={{ opacity: 1 }}
                    transition={SPRING_SNAPPY}
                    className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium"
                    style={{
                      backgroundColor: "var(--accent-soft)",
                      borderColor: "var(--accent)",
                    }}
                  >
                    <StatusMark status="running" color="var(--accent)" size={14} />
                    Formatting transcript
                  </motion.div>
                ) : (
                  <SpecularButton
                    size="sm"
                    radius={12}
                    tint={specularPalette.tint}
                    tintOpacity={0.08}
                    textColor={specularPalette.textColor}
                    lineColor={specularPalette.lineColor}
                    baseColor={specularPalette.baseColor}
                    intensity={0.95}
                    idleIntensity={0.3}
                    glow={0.45}
                    onClick={() => void session.toggleRecording()}
                  >
                    <Mic className="h-3.5 w-3.5" strokeWidth={1.6} style={{ color: "var(--accent)" }} />
                    <span>
                      {settings.hotkeyMode === "hold" ? "Hold" : "Tap"} {hotkeyDisplay} to speak
                    </span>
                  </SpecularButton>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span style={{ color: "var(--muted)" }}>Auto</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} style={{ color: "var(--muted)" }} />
                <span style={{ color: "var(--muted)" }}>Write</span>
                <select
                  aria-label="Output language"
                  value={settings.outputLanguage}
                  onChange={(e) =>
                    void onUpdateSettings({ outputLanguage: e.target.value })
                  }
                  className="max-w-[152px] cursor-pointer truncate rounded-lg border px-2 py-1 text-xs font-medium outline-none"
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

              <div>
                <RubberSegment
                  size="sm"
                  aria-label="Output script"
                  value={settings.outputScript}
                  onChange={(next) => void onUpdateSettings({ outputScript: next as OutputScript })}
                  items={[
                    { value: "native", label: "Native" },
                    { value: "roman", label: "Roman / Hinglish", disabled: !canUseRomanScript },
                  ]}
                />
              </div>
            </div>
          </div>

          <div
            className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-[11px]"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-0.5" style={{ color: "var(--muted)" }}>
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
                    className="cursor-pointer rounded-md border px-2 py-0.5 font-medium [transition:color_150ms_ease,background-color_150ms_ease,border-color_150ms_ease]"
                    style={{
                      backgroundColor: active ? "var(--accent-soft)" : "var(--surface-2)",
                      borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                      color: active ? "var(--text)" : "var(--muted)",
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1">
              <span className="mr-0.5" style={{ color: "var(--muted)" }}>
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
                    className="cursor-pointer rounded-md border px-2 py-0.5 font-medium [transition:color_150ms_ease,background-color_150ms_ease,border-color_150ms_ease]"
                    style={{
                      backgroundColor: active ? "var(--surface-2)" : "transparent",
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
        </section>

        {/* Live Scratchpad & Latest Output Card */}
        <aside className="flex flex-col justify-between gap-4 lg:col-span-6">
          <div
            className="space-y-2 rounded-2xl border p-4"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="font-medium">Try it here</span>
                <span style={{ color: "var(--muted)" }}>
                  Focus and hold <span className="font-mono-key">{hotkeyDisplay}</span>
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenSettings}
                className="cursor-pointer underline-offset-2 hover:underline"
                style={{ color: "var(--muted)" }}
              >
                Change hotkey
              </button>
            </div>
            <textarea
              data-flow-try-box="true"
              value={tryBoxText}
              onChange={(e) => setTryBoxText(e.target.value)}
              rows={2}
              placeholder="Speak Hindi, Tamil, Marathi, or English"
              className="w-full resize-none rounded-xl border px-3.5 py-2 text-sm leading-relaxed outline-none [transition:border-color_150ms_ease] focus:border-[var(--accent)]"
              style={{
                backgroundColor: "var(--surface-2)",
                borderColor: "var(--border-subtle)",
                color: "var(--text)",
              }}
            />
          </div>

          <div
            className="flex-1 space-y-2.5 rounded-2xl border p-4 text-xs"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: session.errorNote ? "var(--danger)" : "var(--border-subtle)",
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
                    <RotateCw className="h-3.5 w-3.5" strokeWidth={1.5} /> Retry clip
                  </Button>
                )}
              </div>
            ) : latestComparison ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{latestComparison.note}</span>
                    {latestComparison.latencyMs !== undefined && (
                      <span
                        className="font-mono-key rounded px-1.5 py-0.5 text-[11px] tabular-nums"
                        style={{
                          backgroundColor: "var(--surface-2)",
                          color: "var(--muted)",
                        }}
                      >
                        {latestComparison.latencyMs} ms
                      </span>
                    )}
                  </div>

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
                          <RotateCw className="h-3 w-3" strokeWidth={1.5} /> Re-run
                        </Button>
                      </>
                    )}
                    {latestComparison.written && (
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => void copyText(latestComparison.written, "latest")}
                      >
                        {copiedKey === "latest" ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-500" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" strokeWidth={1.5} /> Copy
                          </>
                        )}
                      </Button>
                    )}
                    {latestComparison.isLiveSession && (
                      <Button variant="ghost" size="xs" onClick={() => void session.undoLast()}>
                        <Undo2 className="h-3 w-3" strokeWidth={1.5} /> Undo
                      </Button>
                    )}
                    {history.length > 0 && (
                      <button
                        type="button"
                        onClick={onOpenHistory}
                        className="ml-1 cursor-pointer font-medium underline-offset-2 hover:underline"
                        style={{ color: "var(--accent)" }}
                      >
                        History ({history.length})
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div
                    className="rounded-xl px-3 py-2"
                    style={{ backgroundColor: "var(--surface-2)" }}
                  >
                    <span className="block text-[11px]" style={{ color: "var(--muted)" }}>
                      Heard
                    </span>
                    <p className="mt-1 line-clamp-3 select-text text-xs leading-relaxed opacity-90">
                      {latestComparison.heard || "—"}
                    </p>
                  </div>
                  <div
                    className="rounded-xl border px-3 py-2"
                    style={{
                      backgroundColor: "var(--surface-2)",
                      borderColor: "var(--accent)",
                    }}
                  >
                    <span className="block text-[11px] font-medium" style={{ color: "var(--accent)" }}>
                      Written
                    </span>
                    <p className="mt-1 line-clamp-3 select-text text-xs leading-relaxed font-medium">
                      {latestComparison.written || "—"}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-1">
                <div className="font-medium">Latest dictation</div>
                <p style={{ color: "var(--muted)" }}>
                  Your raw speech and formatted output appear side-by-side here after your first recording.
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
