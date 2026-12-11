import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { AlertCircle, Loader2 } from "lucide-react";
import {
  DEFAULT_APP_SETTINGS,
  SAME_AS_SPOKEN_CODE,
  findLanguageByCode,
  type WritingStyle,
} from "@flow/core";
import type { PillViewState } from "../../../shared/ipc.js";

const PILL_BARS = [0.42, 0.7, 0.92, 0.65, 1.0, 0.78, 0.96, 0.62, 0.85, 0.55, 0.72, 0.45];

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

const INITIAL_PILL_STATE: PillViewState = {
  status: "idle",
  level: 0,
  outputLanguage: DEFAULT_APP_SETTINGS.outputLanguage,
  outputScript: DEFAULT_APP_SETTINGS.outputScript,
  writingStyle: DEFAULT_APP_SETTINGS.writingStyle,
  theme: DEFAULT_APP_SETTINGS.theme,
};

export function PillApp() {
  const [pill, setPill] = useState<PillViewState>(INITIAL_PILL_STATE);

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

  const isDark = useMemo(() => {
    if (pill.theme === "system") {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return pill.theme === "dark";
  }, [pill.theme]);

  const langChip = formatLanguageChip(pill.outputLanguage, pill.outputScript);
  const styleChip = STYLE_LABELS[pill.writingStyle] ?? pill.writingStyle;

  const pillSurfaceStyle = isDark
    ? {
        backgroundColor: "rgba(18, 18, 22, 0.92)",
        borderColor:
          pill.status === "error"
            ? "rgba(244, 63, 94, 0.5)"
            : pill.status === "done"
              ? "rgba(16, 185, 129, 0.48)"
              : "rgba(255, 255, 255, 0.14)",
        color: "#f4f4f5",
        boxShadow: "0 14px 36px rgba(0, 0, 0, 0.45)",
      }
    : {
        backgroundColor: "rgba(255, 255, 255, 0.94)",
        borderColor:
          pill.status === "error"
            ? "rgba(225, 29, 72, 0.45)"
            : pill.status === "done"
              ? "rgba(16, 185, 129, 0.45)"
              : "rgba(15, 23, 42, 0.12)",
        color: "#0f172a",
        boxShadow: "0 14px 36px rgba(15, 23, 42, 0.18)",
      };

  const chipStyle = isDark
    ? {
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        borderColor: "rgba(255, 255, 255, 0.1)",
        color: "#e4e4e7",
      }
    : {
        backgroundColor: "rgba(15, 23, 42, 0.06)",
        borderColor: "rgba(15, 23, 42, 0.08)",
        color: "#334155",
      };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-screen w-screen items-end justify-center pb-3">
        <AnimatePresence mode="wait">
          {pill.status !== "idle" && (
            <motion.div
              key={pill.status === "error" ? "pill-error" : "pill-active"}
              layout
              initial={{ opacity: 0, y: 14, scale: 0.92 }}
              animate={
                pill.status === "error"
                  ? {
                      opacity: 1,
                      y: 0,
                      scale: 1,
                      x: [0, -7, 7, -5, 5, -2, 0],
                    }
                  : { opacity: 1, y: 0, scale: 1, x: 0 }
              }
              exit={{ opacity: 0, y: 10, scale: 0.94 }}
              transition={{
                type: "spring",
                stiffness: 440,
                damping: 30,
                x: { duration: 0.36, ease: "easeInOut" },
              }}
              className="relative flex h-12 max-w-[408px] items-center gap-3 overflow-hidden rounded-full border px-4 backdrop-blur-xl"
              style={pillSurfaceStyle}
            >
              {/* Processing soft shimmer sweep */}
              {pill.status === "processing" && (
                <motion.div
                  aria-hidden="true"
                  initial={{ x: "-100%" }}
                  animate={{ x: "200%" }}
                  transition={{
                    repeat: Infinity,
                    duration: 1.25,
                    ease: "linear",
                  }}
                  className="pointer-events-none absolute inset-y-0 w-1/2"
                  style={{
                    background: isDark
                      ? "linear-gradient(90deg, transparent, rgba(99, 102, 241, 0.22), transparent)"
                      : "linear-gradient(90deg, transparent, rgba(79, 70, 229, 0.16), transparent)",
                  }}
                />
              )}

              {/* State icon + primary content */}
              {pill.status === "listening" && (
                <>
                  <motion.span
                    animate={{ scale: [1, 1.28, 1], opacity: [0.85, 1, 0.85] }}
                    transition={{ repeat: Infinity, duration: 1.2, ease: "easeInOut" }}
                    className="h-2.5 w-2.5 shrink-0 rounded-full bg-indigo-500"
                  />
                  <div className="flex h-6 items-center gap-[3px]" aria-label="Listening waveform">
                    {PILL_BARS.map((shape, idx) => {
                      const heightScale = Math.max(
                        0.18,
                        Math.min(1, pill.level * shape * 1.2 + 0.12)
                      );
                      return (
                        <motion.span
                          key={idx}
                          animate={{ scaleY: heightScale }}
                          transition={{ type: "spring", stiffness: 420, damping: 24 }}
                          className="h-5 w-[3px] origin-center rounded-full bg-indigo-500"
                        />
                      );
                    })}
                  </div>
                </>
              )}

              {pill.status === "processing" && (
                <div className="relative flex items-center gap-2 text-xs font-medium">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                  <span>{pill.message ?? "Formatting..."}</span>
                </div>
              )}

              {pill.status === "done" && (
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <motion.div
                    initial={{ scale: 0.6 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 520, damping: 22 }}
                    className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white"
                  >
                    <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none">
                      <motion.path
                        d="M3.5 8.5L6.5 11.5L12.5 4.5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.24, ease: "easeOut" }}
                      />
                    </svg>
                  </motion.div>
                  <span className="text-emerald-500">{pill.message ?? "Typed"}</span>
                </div>
              )}

              {pill.status === "error" && (
                <div className="flex items-center gap-2 text-xs">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
                  <span className="max-w-[230px] truncate font-medium">
                    {pill.message ?? "Could not complete"}
                  </span>
                  <button
                    type="button"
                    onClick={() => void window.flowApi.openMainWindow()}
                    className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition hover:opacity-85"
                    style={chipStyle}
                  >
                    Open
                  </button>
                </div>
              )}

              {/* Quick language & style chips while listening or processing */}
              {(pill.status === "listening" || pill.status === "processing") && (
                <div className="relative flex items-center gap-1.5 pl-1">
                  <button
                    type="button"
                    onClick={() => void window.flowApi.cyclePillLanguage()}
                    title="Click to switch output language"
                    className="rounded-full border px-2 py-0.5 text-[11px] font-semibold transition hover:opacity-85"
                    style={chipStyle}
                  >
                    {langChip}
                  </button>
                  <button
                    type="button"
                    onClick={() => void window.flowApi.cyclePillStyle()}
                    title="Click to switch writing style"
                    className="rounded-full border px-2 py-0.5 text-[11px] font-medium transition hover:opacity-85"
                    style={chipStyle}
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
