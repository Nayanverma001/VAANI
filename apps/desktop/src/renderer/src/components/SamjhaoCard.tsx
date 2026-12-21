import { useEffect, useMemo, useRef, useState } from "react";
import { MotionConfig, motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  Check,
  Copy,
  GripHorizontal,
  Mic,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { DEFAULT_APP_SETTINGS, type ExplainLevel } from "@flow/core";
import {
  EXPLAIN_LEVEL_OPTIONS,
  type SamjhaoViewState,
} from "../../../shared/ipc.js";
import { applyDocumentAppearance, resolveThemePreset } from "../design/theme.js";
import { useSamjhaoVoiceFollowUp } from "../hooks/useSamjhaoVoiceFollowUp.js";
import { SamjhaoExplanationView } from "./SamjhaoExplanationView.js";

const INITIAL_SAMJHAO_STATE: SamjhaoViewState = {
  requestId: "samjhao-0",
  status: "idle",
  level: DEFAULT_APP_SETTINGS.samjhaoLevel,
  outputLanguage: "en",
  truncated: false,
  answer: "",
  turns: [],
  cached: false,
  theme: DEFAULT_APP_SETTINGS.theme,
  fontStyle: DEFAULT_APP_SETTINGS.fontStyle,
  accentColor: DEFAULT_APP_SETTINGS.accentColor,
  lowPowerVisuals: DEFAULT_APP_SETTINGS.lowPowerVisuals,
  samjhaoHotkey: DEFAULT_APP_SETTINGS.samjhaoHotkey,
};

/**
 * Floating non-focusing Samjhao overlay card anchored near the active selection.
 * Never steals focus from external apps, pauses inactivity close while hovered,
 * and allows dragging from its subtle top header bar.
 */
export function SamjhaoCard() {
  const reducedMotion = useReducedMotion();
  const [state, setState] = useState<SamjhaoViewState>(INITIAL_SAMJHAO_STATE);
  const [streamAnswer, setStreamAnswer] = useState<{
    requestId: string;
    text: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const cardRef = useRef<HTMLDivElement>(null);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const voice = useSamjhaoVoiceFollowUp(state.status !== "idle");

  useEffect(() => {
    let active = true;

    void window.flowApi.getSamjhaoState().then((initial) => {
      if (active) setState(initial);
    });

    const unsubState = window.flowApi.onSamjhaoStateChanged((next) => {
      setState(next);
      setStreamAnswer((prev) => {
        if (!prev) return null;
        if (next.status === "idle" || next.requestId !== prev.requestId || next.status === "done") {
          return null;
        }
        return prev;
      });
    });

    const unsubChunk = window.flowApi.onSamjhaoChunk((chunk) => {
      setStreamAnswer({ requestId: chunk.requestId, text: chunk.accumulated });
    });

    return () => {
      active = false;
      unsubState();
      unsubChunk();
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
    const el = cardRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const sendHeight = () => {
      const measured = Math.ceil(el.getBoundingClientRect().height);
      if (measured > 0) {
        window.flowApi.setSamjhaoCardHeight(measured + 2);
      }
    };

    sendHeight();
    const ro = new ResizeObserver(sendHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, [state.status, state.answer, streamAnswer?.text, state.level]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const activeAnswer =
    streamAnswer && streamAnswer.requestId === state.requestId
      ? streamAnswer.text
      : state.answer;

  const isDark = appearance.base === "dark";
  const skipMotion = Boolean(reducedMotion || state.lowPowerVisuals);

  function handleDragStart(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement | null)?.closest("button")) return;

    dragOriginRef.current = { x: event.screenX, y: event.screenY };

    const handleMove = (moveEvent: PointerEvent) => {
      const origin = dragOriginRef.current;
      if (!origin) return;
      const dx = moveEvent.screenX - origin.x;
      const dy = moveEvent.screenY - origin.y;
      if (dx === 0 && dy === 0) return;
      dragOriginRef.current = { x: moveEvent.screenX, y: moveEvent.screenY };
      window.flowApi.dragSamjhaoCardBy(dx, dy);
    };

    const handleEnd = () => {
      dragOriginRef.current = null;
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleEnd);
      window.removeEventListener("pointercancel", handleEnd);
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleEnd);
    window.addEventListener("pointercancel", handleEnd);
  }

  async function handleCopy() {
    if (!activeAnswer.trim()) return;
    let ok = await window.flowApi.copyText(activeAnswer).catch(() => false);
    if (!ok) {
      ok = await navigator.clipboard
        .writeText(activeAnswer)
        .then(() => true)
        .catch(() => false);
    }
    if (ok) setCopied(true);
  }

  const isNoticeOnly = state.status === "empty" || state.status === "blocked";

  return (
    <MotionConfig reducedMotion={skipMotion ? "always" : "user"}>
      <div className="w-full">
        <motion.div
          ref={cardRef}
          key={state.status === "reading" ? "card-reading" : "card-active"}
          initial={skipMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={skipMotion ? { duration: 0 } : { duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
          onMouseEnter={() => window.flowApi.setSamjhaoInteractionPause(true)}
          onMouseLeave={() => window.flowApi.setSamjhaoInteractionPause(false)}
          className="overflow-hidden rounded-2xl border backdrop-blur-2xl"
          style={{
            backgroundColor: isDark
              ? "rgba(11, 14, 22, 0.94)"
              : "rgba(255, 255, 255, 0.96)",
            borderColor: "var(--border-subtle)",
            boxShadow: isDark
              ? "0 20px 44px -12px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(255,255,255,0.06)"
              : "0 18px 40px -12px rgba(15, 23, 42, 0.24)",
            color: "var(--text)",
          }}
        >
          {/* Compact Drag Handle & Header */}
          <div
            onPointerDown={handleDragStart}
            className="flex h-8 cursor-grab items-center justify-between border-b px-3 select-none active:cursor-grabbing"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-medium">
              <Sparkles
                className="h-3.5 w-3.5 shrink-0"
                strokeWidth={1.7}
                style={{ color: "var(--accent)" }}
              />
              <span>Vaani Clarity</span>
              {!isNoticeOnly && (
                <span
                  className="rounded px-1.5 py-0.5 text-[10px] uppercase"
                  style={{
                    backgroundColor: "var(--surface-2)",
                    color: "var(--muted)",
                  }}
                >
                  {state.outputLanguage}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              <GripHorizontal
                className="h-3.5 w-3.5 opacity-35"
                strokeWidth={1.6}
                aria-hidden="true"
              />
              <button
                type="button"
                aria-label="Close Clarity"
                onClick={() => void window.flowApi.closeSamjhaoCard()}
                className="flex h-5.5 w-5.5 cursor-pointer items-center justify-center rounded-md opacity-70 [transition:background-color_130ms_ease,opacity_130ms_ease] hover:bg-[var(--surface-2)] hover:opacity-100"
                style={{ color: "var(--muted)" }}
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.8} />
              </button>
            </div>
          </div>

          {/* Card Body */}
          <div className="px-3.5 py-2.5">
            {state.status === "reading" && (
              <div className="space-y-2 py-1">
                <div className="flex items-center gap-2 text-xs" style={{ color: "var(--muted)" }}>
                  <span
                    className="h-2 w-2 animate-pulse rounded-full"
                    style={{ backgroundColor: "var(--accent)" }}
                  />
                  <span>Selected text padh raha hoon...</span>
                </div>
                <div className="space-y-1.5">
                  <div
                    className="h-3 w-4/5 animate-pulse rounded-full"
                    style={{ backgroundColor: "var(--surface-2)" }}
                  />
                  <div
                    className="h-3 w-3/5 animate-pulse rounded-full"
                    style={{ backgroundColor: "var(--surface-2)" }}
                  />
                </div>
              </div>
            )}

            {(state.status === "empty" || state.status === "blocked") && (
              <div className="flex items-center gap-2 py-1 text-xs">
                <ShieldAlert
                  className="h-4 w-4 shrink-0"
                  strokeWidth={1.7}
                  style={{ color: "var(--danger)" }}
                />
                <span style={{ color: "var(--text)" }}>
                  {state.errorMessage ?? "Pehle text select karo"}
                </span>
              </div>
            )}

            {state.status === "error" && (
              <div className="space-y-2 py-0.5 text-xs">
                <div className="flex items-start gap-2">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    strokeWidth={1.7}
                    style={{ color: "var(--danger)" }}
                  />
                  <span className="leading-relaxed" style={{ color: "var(--text)" }}>
                    {state.errorMessage ?? "Could not explain right now."}
                  </span>
                </div>
              </div>
            )}

            {(state.status === "streaming" || state.status === "done") && (
              <div className="max-h-[218px] overflow-y-auto pr-1">
                <SamjhaoExplanationView
                  answer={activeAnswer}
                  turns={state.turns}
                  streaming={state.status === "streaming"}
                  truncated={state.truncated}
                  truncationNotice={state.truncationNotice}
                  fallbackNotice={state.fallbackNotice}
                  compact
                />
              </div>
            )}
          </div>

          {/* Footer Controls */}
          {!isNoticeOnly && state.status !== "idle" && (
            <div
              className="space-y-2 border-t px-3 py-2 select-none"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              {/* Level Switcher */}
              <div className="flex items-center gap-1">
                {EXPLAIN_LEVEL_OPTIONS.map((opt) => {
                  const active = state.level === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => void window.flowApi.setSamjhaoLevel(opt.id as ExplainLevel)}
                      className="flex-1 cursor-pointer rounded-lg border px-1.5 py-1 text-center text-[11px] font-medium [transition:background-color_130ms_ease,border-color_130ms_ease,color_130ms_ease]"
                      style={{
                        backgroundColor: active ? "var(--accent-soft)" : "transparent",
                        borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                        color: active ? "var(--text)" : "var(--muted)",
                      }}
                      title={opt.desc}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>

              {/* Action Strip */}
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!activeAnswer.trim()}
                    onClick={() => void handleCopy()}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 [transition:background-color_130ms_ease,border-color_130ms_ease] hover:border-[var(--accent)]/60 disabled:opacity-40"
                    style={{
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "var(--surface-2)",
                      color: "var(--text)",
                    }}
                  >
                    {copied ? (
                      <>
                        <Check className="h-3 w-3" style={{ color: "var(--accent-2)" }} />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void window.flowApi.retrySamjhao()}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 [transition:background-color_130ms_ease,border-color_130ms_ease] hover:border-[var(--accent)]/60"
                    style={{
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "var(--surface-2)",
                      color: "var(--text)",
                    }}
                    title="Retry explanation"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Retry</span>
                  </button>

                  <button
                    type="button"
                    disabled={
                      voice.transcribing ||
                      state.status === "streaming" ||
                      state.status === "reading"
                    }
                    onClick={() => void voice.toggleVoiceFollowUp()}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 [transition:background-color_130ms_ease,border-color_130ms_ease] hover:border-[var(--accent)]/60 disabled:cursor-default disabled:opacity-45"
                    style={{
                      borderColor: voice.recording ? "var(--accent)" : "var(--border-subtle)",
                      backgroundColor: voice.recording ? "var(--accent-soft)" : "var(--surface-2)",
                      color: voice.recording ? "var(--accent)" : "var(--text)",
                    }}
                    title={
                      voice.recording
                        ? "Stop & ask follow-up"
                        : "Speak a follow-up question"
                    }
                  >
                    {voice.recording ? (
                      <>
                        <Square className="h-2.5 w-2.5 fill-current" />
                        <span>Send</span>
                      </>
                    ) : (
                      <>
                        <Mic className="h-3 w-3" />
                        <span>{voice.transcribing ? "Wait..." : "Ask"}</span>
                      </>
                    )}
                  </button>
                </div>

                <span className="truncate text-[10px]" style={{ color: "var(--muted)" }}>
                  {voice.recording
                    ? `Listening ${Math.round(voice.audioLevel * 100)}%`
                    : state.cached
                      ? "Instant cache"
                      : "Esc to close"}
                </span>
              </div>

              {voice.voiceError && (
                <div className="text-[11px]" style={{ color: "var(--danger)" }}>
                  {voice.voiceError}
                </div>
              )}
            </div>
          )}
        </motion.div>
      </div>
    </MotionConfig>
  );
}
