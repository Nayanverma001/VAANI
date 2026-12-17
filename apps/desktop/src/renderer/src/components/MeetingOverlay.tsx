import { useEffect, useMemo, useRef, useState } from "react";
import { MotionConfig, motion, useReducedMotion } from "motion/react";
import {
  ChevronDown,
  ChevronUp,
  GripHorizontal,
  Languages,
  Pause,
  Play,
  Square,
  Star,
  Volume2,
  VolumeX,
} from "lucide-react";
import { DEFAULT_APP_SETTINGS, type OutputScript } from "@flow/core";
import type { MeetingViewState } from "../../../shared/ipc.js";
import { applyDocumentAppearance, resolveThemePreset } from "../design/theme.js";

const INITIAL_OVERLAY_STATE: MeetingViewState = {
  sessionId: "meeting-0",
  title: "Meeting",
  status: "idle",
  mode: DEFAULT_APP_SETTINGS.meetingMode,
  outputLanguage: "en",
  outputScript: "native",
  speakers: [],
  segments: [],
  avgDelayMs: 0,
  collapsed: false,
  loopbackMode: "renderer-display-media",
  voiceMuted: false,
  voiceVolume: 0.9,
  cloningConsentAccepted: false,
  cloningActiveCount: 0,
  catchingUpCount: 0,
  theme: DEFAULT_APP_SETTINGS.theme,
  fontStyle: DEFAULT_APP_SETTINGS.fontStyle,
  accentColor: DEFAULT_APP_SETTINGS.accentColor,
  lowPowerVisuals: DEFAULT_APP_SETTINGS.lowPowerVisuals,
};

const QUICK_OVERLAY_TARGETS: ReadonlyArray<{
  id: string;
  lang: string;
  script: OutputScript;
  short: string;
  label: string;
}> = [
  { id: "en-native", lang: "en", script: "native", short: "EN", label: "English" },
  { id: "hi-roman", lang: "hi", script: "roman", short: "Hinglish", label: "Hinglish" },
  { id: "hi-native", lang: "hi", script: "native", short: "HI", label: "हिन्दी" },
  { id: "mr-native", lang: "mr", script: "native", short: "MR", label: "मराठी" },
  { id: "ta-native", lang: "ta", script: "native", short: "TA", label: "தமிழ்" },
  { id: "te-native", lang: "te", script: "native", short: "TE", label: "తెలుగు" },
  { id: "bn-native", lang: "bn", script: "native", short: "BN", label: "বাংলা" },
  { id: "gu-native", lang: "gu", script: "native", short: "GU", label: "ગુજરાતી" },
  { id: "es-native", lang: "es", script: "native", short: "ES", label: "Español" },
];

/**
 * Always-on-top, non-focusing live Meeting Captions overlay (`420px` wide).
 * Supports drag repositioning, collapsing to a compact live bar, live target switching, Pause/Stop, and Mark Important.
 */
export function MeetingOverlay() {
  const reducedMotion = useReducedMotion();
  const [state, setState] = useState<MeetingViewState>(INITIAL_OVERLAY_STATE);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let active = true;
    void window.flowApi.getMeetingState().then((initial) => {
      if (active) setState(initial);
    });
    const unsub = window.flowApi.onMeetingStateChanged((next) => {
      setState(next);
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const appearance = useMemo(
    () =>
      applyDocumentAppearance(
        resolveThemePreset(state.theme),
        state.accentColor || DEFAULT_APP_SETTINGS.accentColor,
        state.fontStyle
      ),
    [state.theme, state.accentColor, state.fontStyle]
  );

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const sendHeight = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h > 0) {
        window.flowApi.setMeetingOverlayHeight(h + 2);
      }
    };
    sendHeight();
    const ro = new ResizeObserver(sendHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, [state.collapsed, state.segments.length, state.status, langMenuOpen]);

  useEffect(() => {
    const feed = feedRef.current;
    if (feed && !state.collapsed) {
      feed.scrollTop = feed.scrollHeight;
    }
  }, [state.segments.length, state.collapsed]);

  function handleDragStart(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement | null)?.closest("button")) return;

    dragOriginRef.current = { x: event.screenX, y: event.screenY };
    const onMove = (e: PointerEvent) => {
      const origin = dragOriginRef.current;
      if (!origin) return;
      const dx = e.screenX - origin.x;
      const dy = e.screenY - origin.y;
      if (dx === 0 && dy === 0) return;
      dragOriginRef.current = { x: e.screenX, y: e.screenY };
      window.flowApi.dragMeetingOverlayBy(dx, dy);
    };
    const onEnd = () => {
      dragOriginRef.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
  }

  const isDark = appearance.base === "dark";
  const skipMotion = Boolean(reducedMotion || state.lowPowerVisuals);
  const speakerColors = new Map(state.speakers.map((s) => [s.id, s.color]));
  const recentSegments = state.segments.slice(-5);
  const isLive = state.status === "live";
  const isPaused = state.status === "paused";
  const delaySec = state.avgDelayMs > 0 ? (state.avgDelayMs / 1000).toFixed(1) : null;
  const activeTarget = QUICK_OVERLAY_TARGETS.find(
    (t) => t.lang === state.outputLanguage && t.script === state.outputScript
  );
  const targetBadge =
    activeTarget?.short ??
    `${state.outputLanguage.toUpperCase()}${state.outputScript === "roman" ? " Rom" : ""}`;

  return (
    <MotionConfig reducedMotion={skipMotion ? "always" : "user"}>
      <div className="w-full">
        <motion.div
          ref={rootRef}
          initial={skipMotion ? false : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={skipMotion ? { duration: 0 } : { duration: 0.14 }}
          className="overflow-hidden rounded-2xl border backdrop-blur-2xl"
          style={{
            backgroundColor: isDark
              ? "rgba(13, 17, 26, 0.97)"
              : "rgba(255, 255, 255, 0.97)",
            borderColor: "var(--border-subtle)",
            boxShadow: isDark
              ? "0 18px 40px -12px rgba(0,0,0,0.72)"
              : "0 16px 36px -12px rgba(15,23,42,0.22)",
            color: appearance.meta.textHex,
          }}
        >
          {/* Header & Drag Strip */}
          <div
            onPointerDown={handleDragStart}
            className="flex h-10 cursor-grab items-center justify-between gap-2 px-3 select-none active:cursor-grabbing"
            style={{
              borderBottom: state.collapsed
                ? "none"
                : "1px solid var(--border-subtle)",
            }}
          >
            <div className="flex min-w-0 items-center gap-2 text-[11px] font-medium">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  isLive && !skipMotion ? "animate-pulse" : ""
                }`}
                style={{
                  backgroundColor: isLive
                    ? "#ef4444"
                    : isPaused
                      ? "var(--danger)"
                      : "var(--muted)",
                }}
              />
              <span className="shrink-0 whitespace-nowrap">
                {isPaused ? "Paused" : "Live"}
              </span>
              {delaySec && (
                <span
                  className="font-mono-key shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px]"
                  style={{
                    backgroundColor: "var(--surface-2)",
                    color: "var(--muted)",
                  }}
                >
                  {delaySec}s
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              {state.mode !== "transcribe" && (
                <button
                  type="button"
                  aria-label="Switch caption language"
                  title="Switch output language live"
                  onClick={() => setLangMenuOpen((prev) => !prev)}
                  className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border px-1.5 text-[10px] font-medium hover:border-[var(--accent)]"
                  style={{
                    borderColor: langMenuOpen ? "var(--accent)" : "var(--border-subtle)",
                    backgroundColor: "var(--surface-2)",
                    color: "var(--text)",
                  }}
                >
                  <Languages className="h-3 w-3" />
                  <span>{targetBadge}</span>
                </button>
              )}

              {state.mode === "interpret-voice" && (
                <button
                  type="button"
                  aria-label={state.voiceMuted ? "Unmute interpreted voice" : "Mute interpreted voice"}
                  title={state.voiceMuted ? "Unmute neutral voice" : "Mute neutral voice"}
                  onClick={() =>
                    void window.flowApi.setMeetingVoiceControls({ muted: !state.voiceMuted })
                  }
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md hover:bg-[var(--surface-2)]"
                  style={{ color: state.voiceMuted ? "var(--danger)" : "var(--text)" }}
                >
                  {state.voiceMuted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </button>
              )}

              <button
                type="button"
                aria-label="Mark latest important"
                title="Mark important"
                onClick={() => void window.flowApi.toggleMeetingImportant()}
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md hover:bg-[var(--surface-2)]"
                style={{ color: "var(--muted)" }}
              >
                <Star className="h-3.5 w-3.5" />
              </button>

              {isLive ? (
                <button
                  type="button"
                  aria-label="Pause meeting"
                  title="Pause"
                  onClick={() => void window.flowApi.pauseMeeting()}
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md hover:bg-[var(--surface-2)]"
                  style={{ color: "var(--text)" }}
                >
                  <Pause className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  aria-label="Resume meeting"
                  title="Resume"
                  onClick={() => void window.flowApi.resumeMeeting()}
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md hover:bg-[var(--surface-2)]"
                  style={{ color: "var(--accent)" }}
                >
                  <Play className="h-3.5 w-3.5" />
                </button>
              )}

              <button
                type="button"
                aria-label="Stop meeting"
                title="Stop & summarize"
                onClick={() => void window.flowApi.stopMeeting()}
                className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] font-medium hover:brightness-110"
                style={{
                  borderColor: "rgba(239,68,68,0.45)",
                  backgroundColor: "rgba(239,68,68,0.14)",
                  color: "#ef4444",
                }}
              >
                <Square className="h-2.5 w-2.5 fill-current" />
                Stop
              </button>

              <GripHorizontal className="mx-0.5 h-3.5 w-3.5 opacity-35" />

              <button
                type="button"
                aria-label={state.collapsed ? "Expand captions" : "Collapse captions"}
                onClick={() =>
                  window.flowApi.setMeetingOverlayCollapsed(!state.collapsed)
                }
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md hover:bg-[var(--surface-2)]"
                style={{ color: "var(--muted)" }}
              >
                {state.collapsed ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronUp className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Live non-focusing target language switcher */}
          {langMenuOpen && state.mode !== "transcribe" && (
            <div
              className="grid grid-cols-3 gap-1.5 border-b px-3 py-2"
              style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--surface)" }}
            >
              {QUICK_OVERLAY_TARGETS.map((item) => {
                const selected =
                  state.outputLanguage === item.lang && state.outputScript === item.script;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setLangMenuOpen(false);
                      void window.flowApi.setMeetingOutputTarget(item.lang, item.script);
                    }}
                    className="cursor-pointer rounded-md border px-2 py-1 text-[11px] font-medium hover:border-[var(--accent)]"
                    style={{
                      borderColor: selected ? "var(--accent)" : "var(--border-subtle)",
                      backgroundColor: selected ? "var(--accent-soft)" : "var(--surface-2)",
                      color: "var(--text)",
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Expanded Live Captions */}
          {!state.collapsed && (
            <div
              ref={feedRef}
              className="max-h-[290px] space-y-2.5 overflow-y-auto px-3.5 py-2.5 select-text"
              style={{
                fontFamily:
                  '"Instrument Sans", "Noto Sans Devanagari", "Noto Sans Tamil", sans-serif',
              }}
            >
              {recentSegments.length === 0 ? (
                <div className="py-3 text-xs" style={{ color: "var(--muted)" }}>
                  Listening to your mic &amp; meeting audio — captions appear as soon as someone finishes a phrase...
                </div>
              ) : (
                recentSegments.map((seg) => {
                  const color = speakerColors.get(seg.speakerId) ?? "var(--accent)";
                  return (
                    <div
                      key={seg.id}
                      className="space-y-0.5 border-b pb-2 last:border-b-0 last:pb-0"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          <span className="font-medium">{seg.speakerLabel}</span>
                          <span
                            className="font-mono-key rounded px-1 py-0.2 text-[10px] uppercase"
                            style={{
                              backgroundColor: "var(--surface-2)",
                              color: "var(--muted)",
                            }}
                          >
                            {seg.detectedLanguage}
                          </span>
                          {seg.skippedTranslation && state.mode !== "transcribe" && (
                            <span className="text-[10px]" style={{ color: "var(--muted)" }}>
                              · matched
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void window.flowApi.toggleMeetingImportant(seg.id)}
                          className="cursor-pointer opacity-75 hover:opacity-100"
                          title="Toggle important mark"
                        >
                          <Star
                            className="h-3 w-3"
                            style={{
                              color: seg.markedImportant ? "#f59e0b" : "var(--muted)",
                              fill: seg.markedImportant ? "#f59e0b" : "none",
                            }}
                          />
                        </button>
                      </div>

                      {seg.translatedText ? (
                        <>
                          <div className="text-[11px]" style={{ color: "var(--muted)" }}>
                            {seg.originalText}
                          </div>
                          <div className="text-[13.5px] leading-snug font-medium">
                            {seg.translatedText}
                          </div>
                        </>
                      ) : (
                        <div className="text-[13px] leading-snug">
                          {seg.originalText}
                        </div>
                      )}
                      {seg.errorNote && (
                        <div className="text-[10px]" style={{ color: "var(--danger)" }}>
                          {seg.errorNote}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {!state.collapsed && (state.voiceStatusNote || state.mode === "interpret-voice") && (
            <div
              className="flex items-center justify-between gap-2 border-t px-3.5 py-1.5 text-[10px]"
              style={{ borderColor: "var(--border-subtle)", color: "var(--muted)" }}
            >
              <span className="truncate">
                {state.voiceStatusNote ?? "Headphones recommended · Local audio only"}
              </span>
              {state.mode === "interpret-voice" && (
                <span
                  className="shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 font-medium"
                  style={{
                    backgroundColor:
                      state.cloningConsentAccepted && state.cloningActiveCount > 0
                        ? "var(--accent-soft)"
                        : "var(--surface-2)",
                    color: state.voiceMuted ? "var(--danger)" : appearance.meta.textHex,
                  }}
                >
                  {state.voiceMuted
                    ? "Muted"
                    : state.cloningConsentAccepted && state.cloningActiveCount > 0
                      ? "Interpreted voice (AI)"
                      : "Neutral voice"}
                </span>
              )}
            </div>
          )}
        </motion.div>
      </div>
    </MotionConfig>
  );
}
