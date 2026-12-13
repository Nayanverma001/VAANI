import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { AlertCircle, Mic } from "lucide-react";
import {
  DEFAULT_APP_SETTINGS,
  SAME_AS_SPOKEN_CODE,
  findLanguageByCode,
  type WritingStyle,
} from "@flow/core";
import type { PillViewState } from "../../../shared/ipc.js";
import { SPRING_SNAPPY, UNSLOP_EASE } from "../design/motion.js";
import { applyDocumentAppearance, resolveThemePreset } from "../design/theme.js";
import { StatusMark } from "./react-bits/StatusMark.js";

const PILL_BARS = [
  0.34, 0.58, 0.85, 0.62, 1.0, 0.78, 0.94, 0.68, 0.88, 0.56, 0.76, 0.9, 0.52, 0.36,
];

const STYLE_LABELS: Record<WritingStyle, string> = {
  casual: "Casual",
  formal: "Formal",
  professional: "Pro",
  exact: "Exact",
};

function formatLanguageChip(code: string, script: "native" | "roman"): string {
  if (code === SAME_AS_SPOKEN_CODE) {
    return script === "roman" ? "Auto·Rom" : "Auto";
  }
  if (code === "hi" && script === "roman") {
    return "Hinglish";
  }
  const lang = findLanguageByCode(code);
  const short = (lang?.code ?? code).toUpperCase();
  return script === "roman" && lang?.supportsRomanScript ? `${short}·Rom` : short;
}

function formatHotkeyShort(hotkey: string): string {
  if (hotkey === "RightAlt") return "Right Alt";
  if (hotkey === "AnyAlt") return "Alt";
  if (hotkey === "LeftAlt") return "Left Alt";
  if (hotkey === "RightCtrl") return "Right Ctrl";
  if (hotkey === "CapsLock") return "Caps Lock";
  return hotkey;
}

const INITIAL_PILL_STATE: PillViewState = {
  status: "idle",
  level: 0,
  outputLanguage: DEFAULT_APP_SETTINGS.outputLanguage,
  outputScript: DEFAULT_APP_SETTINGS.outputScript,
  writingStyle: DEFAULT_APP_SETTINGS.writingStyle,
  theme: DEFAULT_APP_SETTINGS.theme,
  accentColor: DEFAULT_APP_SETTINGS.accentColor,
  showFloatingDock: DEFAULT_APP_SETTINGS.showFloatingDock,
  hotkey: DEFAULT_APP_SETTINGS.hotkey,
  hotkeyMode: DEFAULT_APP_SETTINGS.hotkeyMode,
};

/**
 * Floating Wispr-Flow-style bottom indicator capsule.
 * Sits unobtrusively at idle (click-through outside the capsule) and expands dynamically
 * with deep-teal live waveforms the instant the user presses/holds Alt or clicks to speak.
 */
export function PillApp() {
  const [pill, setPill] = useState<PillViewState>(INITIAL_PILL_STATE);
  const [hovered, setHovered] = useState(false);
  const [listenSeconds, setListenSeconds] = useState(0);

  useEffect(() => {
    let active = true;

    void window.flowApi.getPillState().then((initial) => {
      if (active) setPill(initial);
    });

    const unsubscribe = window.flowApi.onPillStateChanged((next) => {
      setPill(next);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const appearance = useMemo(
    () =>
      applyDocumentAppearance(
        resolveThemePreset(pill.theme),
        pill.accentColor || DEFAULT_APP_SETTINGS.accentColor,
      ),
    [pill.theme, pill.accentColor],
  );
  const isDark = appearance.base === "dark";

  useEffect(() => {
    if (pill.status !== "listening") {
      setListenSeconds(0);
      return;
    }
    const started = Date.now();
    const timer = window.setInterval(() => {
      setListenSeconds(Math.floor((Date.now() - started) / 1000));
    }, 250);
    return () => window.clearInterval(timer);
  }, [pill.status]);

  const showIdleDock = pill.status === "idle" && pill.showFloatingDock;
  const visible = pill.status !== "idle" || showIdleDock;
  const langChip = formatLanguageChip(pill.outputLanguage, pill.outputScript);
  const styleChip = STYLE_LABELS[pill.writingStyle] ?? pill.writingStyle;
  const hotkeyShort = formatHotkeyShort(pill.hotkey);
  const mins = Math.floor(listenSeconds / 60);
  const secs = String(listenSeconds % 60).padStart(2, "0");

  const borderColor =
    pill.status === "listening"
      ? "var(--accent-2)"
      : pill.status === "error"
        ? "var(--danger)"
        : pill.status === "done"
          ? "#22a06b"
          : pill.status === "processing"
            ? "var(--accent)"
            : "var(--border-subtle)";

  return (
    <MotionConfig reducedMotion="user">
      <div className="pointer-events-none flex h-screen w-screen items-end justify-center pb-3">
        <AnimatePresence mode="wait">
          {visible && (
            <motion.div
              key={pill.status === "idle" ? "dock-idle" : "dock-active"}
              layout
              initial={{ opacity: 0, y: 8, scale: 0.97 }}
              animate={
                pill.status === "error"
                  ? { opacity: 1, y: 0, scale: 1, x: [0, -4, 4, -2, 0] }
                  : { opacity: 1, y: 0, scale: 1, x: 0 }
              }
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={{
                ...SPRING_SNAPPY,
                x: { duration: 0.24, ease: UNSLOP_EASE },
              }}
              onMouseEnter={() => {
                setHovered(true);
                window.flowApi.setPillInteractive(true);
              }}
              onMouseLeave={() => {
                setHovered(false);
                window.flowApi.setPillInteractive(false);
              }}
              className="pointer-events-auto relative flex items-center overflow-hidden rounded-full border backdrop-blur-xl [transition:border-color_150ms_ease]"
              style={{
                backgroundColor: isDark
                  ? "rgba(13, 13, 17, 0.94)"
                  : "rgba(241, 242, 246, 0.96)",
                borderColor,
                color: "var(--text)",
                height: pill.status === "idle" ? 36 : 48,
                paddingLeft: pill.status === "idle" ? 12 : 16,
                paddingRight: pill.status === "idle" ? 12 : 14,
                gap: pill.status === "idle" ? 8 : 12,
                boxShadow: isDark
                  ? "0 8px 24px -6px rgba(0, 0, 0, 0.64)"
                  : "0 8px 24px -6px rgba(9, 9, 11, 0.14)",
              }}
            >
              {/* Idle resting dock capsule */}
              {pill.status === "idle" && (
                <button
                  type="button"
                  onClick={() => void window.flowApi.toggleManualRecording()}
                  title={`Click or ${pill.hotkeyMode === "hold" ? "hold" : "tap"} ${hotkeyShort} to speak`}
                  className="flex cursor-pointer items-center gap-2 text-xs font-medium"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: "var(--accent)", opacity: hovered ? 1 : 0.85 }}
                  />
                  <span className="flex items-center gap-0.5" aria-hidden="true">
                    <span className="h-2.5 w-0.5 rounded-full opacity-60" style={{ backgroundColor: "var(--text)" }} />
                    <span className="h-3.5 w-0.5 rounded-full" style={{ backgroundColor: "var(--accent)" }} />
                    <span className="h-2 w-0.5 rounded-full opacity-60" style={{ backgroundColor: "var(--text)" }} />
                  </span>
                  <span style={{ color: hovered ? "var(--text)" : "var(--muted)" }}>
                    {pill.hotkeyMode === "hold" ? `Hold ${hotkeyShort}` : `Tap ${hotkeyShort}`}
                  </span>
                </button>
              )}

              {/* Active Listening Waveform */}
              {pill.status === "listening" && (
                <>
                  <button
                    type="button"
                    onClick={() => void window.flowApi.toggleManualRecording()}
                    title="Stop recording"
                    className="relative flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full"
                    style={{ backgroundColor: "var(--accent-2-soft)" }}
                  >
                    <Mic className="relative h-3.5 w-3.5" strokeWidth={1.5} style={{ color: "var(--accent-2)" }} />
                  </button>

                  <div className="flex h-6 items-center gap-[3px]" aria-label="Listening waveform">
                    {PILL_BARS.map((shape, idx) => {
                      const heightScale = Math.max(
                        0.18,
                        Math.min(1, pill.level * shape * 1.25 + 0.16)
                      );
                      return (
                        <motion.span
                          key={idx}
                          animate={{ scaleY: heightScale }}
                          transition={{ duration: 0.08, ease: "easeOut" }}
                          className="h-5 w-[3px] origin-center rounded-full"
                          style={{ backgroundColor: "var(--accent-2)" }}
                        />
                      );
                    })}
                  </div>

                  <span
                    className="font-mono-key text-xs font-medium tabular-nums"
                    style={{ color: "var(--muted)" }}
                  >
                    {mins}:{secs}
                  </span>
                </>
              )}

              {/* Processing State */}
              {pill.status === "processing" && (
                <StatusMark
                  status="running"
                  color="var(--accent)"
                  size={16}
                  fontSize={12}
                  label="Writing"
                />
              )}

              {/* Done Confirmation */}
              {pill.status === "done" && (
                <StatusMark
                  status="done"
                  doneColor="var(--accent-2)"
                  size={16}
                  fontSize={12}
                  label={pill.message ?? "Typed"}
                />
              )}

              {/* Friendly Error State */}
              {pill.status === "error" && (
                <div className="flex items-center gap-2 text-xs">
                  <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} style={{ color: "var(--danger)" }} />
                  <span className="max-w-[240px] truncate font-medium">
                    {pill.message ?? "Could not complete"}
                  </span>
                  <button
                    type="button"
                    onClick={() => void window.flowApi.openMainWindow()}
                    className="cursor-pointer rounded-md border px-2 py-0.5 text-xs font-medium [transition:opacity_150ms_ease] hover:opacity-85"
                    style={{
                      backgroundColor: "var(--surface-2)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    Open
                  </button>
                </div>
              )}

              {/* Quick Language & Style Chips during active states */}
              {(pill.status === "listening" || pill.status === "processing") && (
                <div className="relative flex items-center gap-1.5 pl-0.5">
                  <button
                    type="button"
                    onClick={() => void window.flowApi.cyclePillLanguage()}
                    title="Switch output language"
                    className="cursor-pointer rounded-md border px-2 py-0.5 text-xs font-medium [transition:opacity_150ms_ease] hover:opacity-85"
                    style={{
                      backgroundColor: "var(--surface-2)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    {langChip}
                  </button>
                  <button
                    type="button"
                    onClick={() => void window.flowApi.cyclePillStyle()}
                    title="Switch writing style"
                    className="cursor-pointer rounded-md border px-2 py-0.5 text-xs font-medium [transition:opacity_150ms_ease] hover:opacity-85"
                    style={{
                      backgroundColor: "var(--surface-2)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    {styleChip}
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
