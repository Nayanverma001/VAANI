import { Easing } from "remotion";

export const VIDEO_9X16 = {
  width: 1080,
  height: 1920,
  fps: 30,
} as const;

export const VIDEO_16X9 = {
  width: 1920,
  height: 1080,
  fps: 30,
} as const;

/** Safe zone margins for Instagram Reels / YouTube Shorts overlay elements. */
export const SAFE_9X16 = {
  left: 140,
  right: 140,
  top: 260,
  bottom: 380,
  width: 1080 - 280,
  height: 1920 - 260 - 380,
} as const;

export const SAFE_16X9 = {
  left: 160,
  right: 160,
  top: 100,
  bottom: 120,
  width: 1920 - 320,
  height: 1080 - 220,
} as const;

/** Color tokens aligned with Vaani Obsidian theme (`apps/desktop/src/renderer/src/index.css` & `DESIGN-BRIEF.md`). */
export const COLORS = {
  obsidian: "#0c0a09",
  obsidianTopLift: "#151316",
  surfaceGlass: "rgba(22, 19, 18, 0.72)",
  surfacePill: "rgba(26, 22, 20, 0.78)",
  borderSubtle: "rgba(245, 241, 234, 0.12)",
  borderAccent: "rgba(225, 29, 72, 0.34)",
  textPrimary: "#f5f1ea",
  textSecondary: "rgba(245, 241, 234, 0.6)",
  textMuted: "rgba(245, 241, 234, 0.42)",
  crimson: "#e11d48",
  crimsonDeep: "#881337",
  amber: "#d97706",
  amberWarm: "#f59e0b",
} as const;

export const FONTS = {
  display: '"Instrument Sans", "Noto Sans Devanagari", "Noto Sans Tamil", system-ui, sans-serif',
  devanagari: '"Noto Sans Devanagari", "Instrument Sans", system-ui, sans-serif',
  tamil: '"Noto Sans Tamil", "Instrument Sans", system-ui, sans-serif',
} as const;

/**
 * Motion easing and spring physics synced from `apps/desktop/src/renderer/src/design/motion.ts`.
 * Every value is deterministic when paired with Remotion frame interpolation/springs.
 */
export const EASINGS = {
  unslop: Easing.bezier(0.22, 1, 0.36, 1),
  smoothOut: Easing.bezier(0.16, 1, 0.3, 1),
  inOut: Easing.bezier(0.45, 0, 0.55, 1),
} as const;

export const SPRINGS = {
  snappy: { mass: 0.78, damping: 24, stiffness: 360 },
  smooth: { mass: 1, damping: 28, stiffness: 220 },
  bouncy: { mass: 0.78, damping: 30, stiffness: 360 },
} as const;
