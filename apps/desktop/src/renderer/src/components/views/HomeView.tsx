import { useState } from "react";
import { motion } from "motion/react";
import {
  AlertCircle,
  Check,
  Copy,
  Mic,
  Orbit,
  Palette,
  Play,
  Radio,
  RotateCw,
  Sparkles,
  Square,
  Type,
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
  type MeetingStatus,
  type OutputScript,
  type WritingStyle,
} from "@flow/core";
import type { HotkeyStatus } from "../../../../shared/ipc.js";
import { formatHotkeyLabel } from "../../design/format.js";
import { SPRING_SNAPPY } from "../../design/motion.js";
import {
  BACKGROUND_PRESETS,
  FONT_PRESETS,
  ORB_PRESETS,
  THEME_PRESETS,
  getThemePresetMeta,
  useResolvedAppearance,
} from "../../design/theme.js";
import type { DictationSession } from "../../hooks/useDictationSession.js";
import { VaaniLogo } from "../VaaniLogo.js";
import { VoiceOrb3D } from "../VoiceOrb3D.js";
import { RubberSegment } from "../react-bits/RubberSegment.js";
import SpecularButton from "../react-bits/SpecularButton.js";
import { StatusMark } from "../react-bits/StatusMark.js";
import { Button } from "../ui/button.js";
import { VaaniSelect } from "../ui/vaani-select.js";

interface HomeViewProps {
  settings: AppSettings;
  hotkeyStatus: HotkeyStatus;
  customStyles: CustomStyle[];
  session: DictationSession;
  history: DictationHistoryEntry[];
  meetingStatus?: MeetingStatus;
  onOpenMeeting?: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>, feedback?: string) => Promise<void>;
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
  meetingStatus,
  onOpenMeeting,
  onUpdateSettings,
}: HomeViewProps) {
  const appearance = useResolvedAppearance();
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

  const latestOutput = session.pipelineOutput
    ? {
        heard: session.pipelineOutput.rawTranscript,
        written: session.pipelineOutput.finalText,
        isLiveSession: true,
      }
    : history[0]
      ? {
          heard: history[0].rawTranscript,
          written: history[0].finalText,
          isLiveSession: false,
        }
      : null;

  async function handleCopyWritten() {
    if (!latestOutput?.written) return;
    let ok = await window.flowApi.copyText(latestOutput.written).catch(() => false);
    if (!ok) {
      ok = await navigator.clipboard
        .writeText(latestOutput.written)
        .then(() => true)
        .catch(() => false);
    }
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    }
  }

  const isDark = appearance.base === "dark";
  const currentBgMeta =
    BACKGROUND_PRESETS.find((item) => item.id === settings.backgroundStyle) ?? BACKGROUND_PRESETS[0]!;
  const currentOrbMeta =
    ORB_PRESETS.find((item) => item.id === settings.orbStyle) ?? ORB_PRESETS[0]!;
  const currentFontMeta =
    FONT_PRESETS.find((item) => item.id === settings.fontStyle) ?? FONT_PRESETS[0]!;

  function handleCycleThemePreset() {
    const order = THEME_PRESETS.map((preset) => preset.id);
    const idx = order.indexOf(appearance.preset);
    const nextId = order[(idx + 1) % order.length] ?? "daylight";
    const usesPresetDefaultAccent = THEME_PRESETS.some(
      (preset) => preset.recommendedAccent.toLowerCase() === appearance.accentColor.toLowerCase(),
    );
    void onUpdateSettings({
      theme: nextId,
      ...(usesPresetDefaultAccent
        ? { accentColor: getThemePresetMeta(nextId).recommendedAccent }
        : {}),
    });
  }

  function handleCycleBackgroundStyle() {
    const order = BACKGROUND_PRESETS.map((item) => item.id);
    const idx = order.indexOf(currentBgMeta.id);
    const nextBg = order[(idx + 1) % order.length] ?? "shape-waves";
    void onUpdateSettings({ backgroundStyle: nextBg });
  }

  function handleCycleOrbStyle() {
    const order = ORB_PRESETS.map((item) => item.id);
    const idx = order.indexOf(currentOrbMeta.id);
    const nextOrb = order[(idx + 1) % order.length] ?? "aura";
    void onUpdateSettings({ orbStyle: nextOrb });
  }

  function handleCycleFontStyle() {
    const order = FONT_PRESETS.map((item) => item.id);
    const idx = order.indexOf(currentFontMeta.id);
    const nextFont = order[(idx + 1) % order.length] ?? "signature";
    void onUpdateSettings({ fontStyle: nextFont });
  }

  const specularPalette = isDark
    ? {
        tint: session.isRecording ? appearance.accent2 : appearance.meta.surfaceHex,
        textColor: appearance.meta.textHex,
        lineColor: session.isRecording ? appearance.accent2 : appearance.accentColor,
        baseColor: appearance.meta.surface2Hex,
      }
    : {
        tint: session.isRecording ? appearance.accent2 : appearance.accentColor,
        textColor: appearance.meta.textHex,
        lineColor: session.isRecording ? appearance.accent2 : appearance.accentColor,
        baseColor: appearance.meta.surface2Hex,
      };

  return (
    <div className="flex min-h-full w-full flex-col justify-between pt-4 pb-16">
      {/* Top bar: Vaani badge + conditional connectivity notices on left, quick aesthetic switchers on right */}
      <div className="flex min-h-[34px] flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="vaani-glass inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <VaaniLogo size={18} animateDraw />
            <span className="font-display text-sm tracking-wider" style={{ color: "var(--text)" }}>
              Vaani
            </span>
          </div>

          {(!session.isOnline || session.queuedClips.length > 0 || hotkeyStatus.error) && (
            <div
              className="vaani-glass flex items-center gap-2 rounded-full border px-3 py-1 text-xs"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              {!session.isOnline ? (
                <WifiOff className="h-3.5 w-3.5" strokeWidth={1.5} style={{ color: "var(--accent)" }} />
              ) : (
                <AlertCircle className="h-3.5 w-3.5" strokeWidth={1.5} style={{ color: "var(--accent)" }} />
              )}
              <span>
                {hotkeyStatus.error
                  ? hotkeyStatus.error
                  : !session.isOnline
                    ? "Offline — audio queued"
                    : `${session.queuedClips.length} queued`}
              </span>
              {session.queuedClips.length > 0 && session.isOnline && (
                <Button
                  size="xs"
                  onClick={() => void session.retryAllQueued()}
                  disabled={session.isProcessing}
                >
                  Retry
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="vaani-glass inline-flex items-center rounded-full border p-0.5"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <button
              type="button"
              onClick={handleCycleThemePreset}
              title={`Theme: ${appearance.meta.label}`}
              aria-label="Switch visual theme palette"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-[var(--surface-2)]"
              style={{ color: "var(--accent)" }}
            >
              <Palette className="h-3.5 w-3.5" strokeWidth={1.6} />
            </button>

            <button
              type="button"
              onClick={handleCycleBackgroundStyle}
              title={`Backdrop: ${currentBgMeta.label}`}
              aria-label="Switch animated backdrop"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-[var(--surface-2)]"
              style={{ color: "var(--muted)" }}
            >
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
            </button>

            <button
              type="button"
              onClick={handleCycleOrbStyle}
              title={`Orb: ${currentOrbMeta.label}`}
              aria-label="Switch Voice Orb style"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-[var(--surface-2)]"
              style={{ color: "var(--muted)" }}
            >
              <Orbit className="h-3.5 w-3.5" strokeWidth={1.6} />
            </button>

            <button
              type="button"
              onClick={handleCycleFontStyle}
              title={`Font: ${currentFontMeta.label}`}
              aria-label="Switch typography preset"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-[var(--surface-2)]"
              style={{ color: "var(--muted)" }}
            >
              <Type className="h-3.5 w-3.5" strokeWidth={1.6} />
            </button>
          </div>

          {onOpenMeeting && (
            <button
              type="button"
              onClick={onOpenMeeting}
              title="Open Vaani Meeting Interpreter"
              className="vaani-glass inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[11px] font-medium [transition:transform_150ms_ease,border-color_150ms_ease] hover:-translate-y-0.5 hover:border-[var(--accent)]"
              style={{
                borderColor:
                  meetingStatus && meetingStatus !== "idle"
                    ? "var(--accent)"
                    : "var(--border-subtle)",
                color: "var(--text)",
              }}
            >
              {meetingStatus === "live" ? (
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />
              ) : (
                <Radio className="h-3 w-3" strokeWidth={1.6} />
              )}
              <span>
                {meetingStatus === "live"
                  ? "Live"
                  : meetingStatus === "paused"
                    ? "Paused"
                    : "Meeting"}
              </span>
            </button>
          )}

          {settings.autocorrectEnabled && (
            <span
              title="Live local autocorrect active (zero API)"
              className="vaani-glass inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium"
              style={{ borderColor: "var(--border-subtle)", color: "var(--accent-2)" }}
            >
              <Check className="h-3 w-3" strokeWidth={2.2} />
              Auto-fix
            </span>
          )}

          <span
            className="vaani-glass inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium"
            style={{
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
                  ? "Shortcut error"
                  : "Ready"}
          </span>
        </div>
      </div>

      {/* Upper visual canvas stage (carved ShapeWaves hero or elevated floating Vaani wordmark) */}
      <div className="flex min-h-[268px] flex-col items-center justify-center pt-2 pb-10 lg:min-h-[296px]">
        {settings.backgroundStyle !== "shape-waves" && (
          <motion.div
            key={settings.fontStyle}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_SNAPPY}
            className="pointer-events-none relative -mt-4 flex flex-col items-center text-center select-none"
          >
            <div
              className="absolute top-1/2 left-1/2 -z-20 h-44 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-95 blur-2xl"
              style={{
                background:
                  "radial-gradient(ellipse at center, var(--bg) 48%, transparent 82%)",
              }}
            />
            <div
              className="absolute top-1/2 left-1/2 -z-10 h-36 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-35 blur-3xl"
              style={{
                background:
                  "radial-gradient(circle, var(--accent) 0%, var(--accent-2) 48%, transparent 75%)",
              }}
            />
            <div className="mb-2 opacity-95">
              <VaaniLogo size={42} animateDraw />
            </div>
            <h1
              className="font-display bg-clip-text text-5xl font-normal tracking-wider text-transparent sm:text-6xl lg:text-[68px] lg:leading-[1.05]"
              style={{
                backgroundImage: isDark
                  ? "linear-gradient(135deg, var(--text) 14%, color-mix(in srgb, var(--accent) 52%, var(--text)) 58%, var(--accent-2) 100%)"
                  : "linear-gradient(135deg, var(--text) 16%, var(--accent) 64%, var(--accent-2) 100%)",
                filter: "drop-shadow(0 8px 26px color-mix(in srgb, var(--accent) 26%, transparent))",
              }}
            >
              Vaani
            </h1>
            <div className="mt-2.5 flex items-center gap-3">
              <span
                className="h-px w-10 sm:w-16"
                style={{
                  background: "linear-gradient(to right, transparent, var(--accent))",
                  opacity: 0.65,
                }}
              />
              <span
                className="text-[11px] font-medium tracking-[0.28em] uppercase"
                style={{
                  color: isDark ? "var(--text)" : "var(--muted)",
                  opacity: isDark ? 0.85 : 1,
                  textShadow: isDark ? "0 1px 10px var(--bg)" : undefined,
                }}
              >
                Voice Studio · 20 Languages
              </span>
              <span
                className="h-px w-10 sm:w-16"
                style={{
                  background: "linear-gradient(to left, transparent, var(--accent))",
                  opacity: 0.65,
                }}
              />
            </div>
          </motion.div>
        )}
      </div>

      {/* Lower Frosted Studio Console floating cleanly over full-page backdrop */}
      <div className="mx-auto mt-auto grid w-full max-w-5xl items-stretch gap-4 pt-6 lg:grid-cols-12">
        {/* Acoustic Orb + Core Dictation Controls */}
        <section
          className="vaani-glass flex flex-col justify-between space-y-4 rounded-2xl border p-5 lg:col-span-6"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="my-auto flex flex-wrap items-center gap-5">
            <VoiceOrb3D
              state={session.orbState}
              audioLevel={session.audioLevel}
              orbStyle={settings.orbStyle}
              lowPower={settings.lowPowerVisuals}
              onClick={() => void session.toggleRecording()}
              size={128}
              backdrop="surface"
            />

            <div className="min-w-[210px] flex-1 space-y-3">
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
                    Formatting
                  </motion.div>
                ) : (
                  <SpecularButton
                    size="sm"
                    radius={12}
                    tint={specularPalette.tint}
                    tintOpacity={0.2}
                    textColor={specularPalette.textColor}
                    lineColor={specularPalette.lineColor}
                    baseColor={specularPalette.baseColor}
                    intensity={1}
                    idleIntensity={0.44}
                    shineSize={0.28}
                    glow={0.68}
                    onClick={() => void session.toggleRecording()}
                  >
                    <Mic className="h-3.5 w-3.5" strokeWidth={1.6} style={{ color: "var(--accent)" }} />
                    <span>
                      {settings.hotkeyMode === "hold" ? "Hold" : "Tap"} {hotkeyDisplay} to speak
                    </span>
                  </SpecularButton>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <VaaniSelect
                  ariaLabel="Output language"
                  size="sm"
                  className="max-w-[175px]"
                  minMenuWidth={210}
                  value={settings.outputLanguage}
                  onValueChange={(next) =>
                    void onUpdateSettings({ outputLanguage: next })
                  }
                  options={[
                    { value: SAME_AS_SPOKEN_CODE, label: "Same as spoken" },
                    ...SUPPORTED_LANGUAGES.map((lang) => ({
                      value: lang.code,
                      label: `${lang.name} (${lang.nativeName})`,
                    })),
                  ]}
                />

                <RubberSegment
                  size="sm"
                  aria-label="Output script"
                  value={settings.outputScript}
                  onChange={(next) => void onUpdateSettings({ outputScript: next as OutputScript })}
                  items={[
                    { value: "native", label: "Native" },
                    { value: "roman", label: "Roman", disabled: !canUseRomanScript },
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
                    className="vaani-btn-sheen cursor-pointer rounded-lg border px-2.5 py-1 font-medium [transition:transform_160ms_cubic-bezier(0.22,1,0.36,1),color_150ms_ease,background_160ms_ease,border-color_160ms_ease,box-shadow_200ms_ease] hover:-translate-y-[1.5px] hover:border-[var(--accent)]/80 hover:text-[var(--text)] hover:shadow-[0_8px_18px_-6px_var(--accent-soft)] active:scale-[0.97]"
                    style={{
                      background: active
                        ? "linear-gradient(180deg, color-mix(in srgb, var(--accent) 22%, transparent), color-mix(in srgb, var(--accent) 9%, transparent))"
                        : "var(--surface-2)",
                      borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                      boxShadow: active
                        ? "inset 0 1px 0 rgba(255,255,255,0.16), 0 6px 14px -6px var(--accent-soft)"
                        : undefined,
                      color: active ? "var(--text)" : "var(--muted)",
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1">
              {CORRECTIONS.map((item) => {
                const active = settings.correctionLevel === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() =>
                      void onUpdateSettings({ correctionLevel: item.value })
                    }
                    className="vaani-btn-sheen cursor-pointer rounded-lg border px-2.5 py-1 font-medium [transition:transform_160ms_cubic-bezier(0.22,1,0.36,1),color_150ms_ease,background_160ms_ease,border-color_160ms_ease,box-shadow_200ms_ease] hover:-translate-y-[1.5px] hover:border-[var(--accent)]/80 hover:text-[var(--text)] hover:shadow-[0_8px_18px_-6px_var(--accent-soft)] active:scale-[0.97]"
                    style={{
                      background: active
                        ? "linear-gradient(180deg, color-mix(in srgb, var(--accent) 20%, transparent), color-mix(in srgb, var(--accent) 8%, transparent))"
                        : "var(--surface-2)",
                      borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                      boxShadow: active
                        ? "inset 0 1px 0 rgba(255,255,255,0.14)"
                        : undefined,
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

        {/* Minimal Try Box & Live Transcript Comparison */}
        <aside className="flex flex-col justify-between gap-4 lg:col-span-6">
          <div
            className="vaani-glass rounded-2xl border p-4"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <textarea
              data-flow-try-box="true"
              value={tryBoxText}
              onChange={(e) => setTryBoxText(e.target.value)}
              rows={2}
              placeholder={`Try it here — focus and hold ${hotkeyDisplay}`}
              className="w-full resize-none rounded-xl border px-3.5 py-2 text-sm leading-relaxed outline-none [transition:border-color_150ms_ease] focus:border-[var(--accent)]"
              style={{
                backgroundColor: "var(--surface-2)",
                borderColor: "var(--border-subtle)",
                color: "var(--text)",
              }}
            />
          </div>

          <div
            className="vaani-glass flex-1 space-y-2.5 rounded-2xl border p-4 text-xs"
            style={{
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
            ) : latestOutput ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium" style={{ color: "var(--muted)" }}>
                    Latest output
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
                          <RotateCw className="h-3 w-3" strokeWidth={1.5} /> Re-run
                        </Button>
                      </>
                    )}
                    {latestOutput.written && (
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => void handleCopyWritten()}
                      >
                        {copied ? (
                          <>
                            <Check className="h-3 w-3" style={{ color: "var(--accent)" }} /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" strokeWidth={1.5} /> Copy
                          </>
                        )}
                      </Button>
                    )}
                    {latestOutput.isLiveSession && (
                      <Button variant="ghost" size="xs" onClick={() => void session.undoLast()}>
                        <Undo2 className="h-3 w-3" strokeWidth={1.5} /> Undo
                      </Button>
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
                      {latestOutput.heard || "—"}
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
                      {latestOutput.written || "—"}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-1">
                <div className="font-medium">Latest output</div>
                <p style={{ color: "var(--muted)" }}>
                  Your raw speech and formatted text appear here after your first recording.
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
