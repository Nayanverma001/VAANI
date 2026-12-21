import { Easing, interpolate, spring } from "remotion";

export type EaseFn = (t: number) => number;

/**
 * Motion primitives adapted from `Leonxlnx/cinetic` + `cut-the-curve`:
 * exponential arrival, sharp departure, log-space camera zoom, and velocity-matched seams.
 */
export const EASE = {
  expoOut: Easing.bezier(0.16, 1, 0.3, 1),
  expoIn: Easing.bezier(0.7, 0, 0.84, 0),
  power4Out: Easing.bezier(0.12, 0.92, 0.24, 1),
  power4In: Easing.bezier(0.76, 0, 0.88, 0.08),
  smoothInOut: Easing.bezier(0.45, 0, 0.22, 1),
  backOut: Easing.bezier(0.34, 1.48, 0.64, 1),
  linear: (t: number) => t,
} as const;

export const SPRING_CFG = {
  card: { mass: 0.9, damping: 24, stiffness: 280 },
  snap: { mass: 0.72, damping: 22, stiffness: 390 },
  hero: { mass: 1.15, damping: 26, stiffness: 210 },
} as const;

export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

export const at = (
  frame: number,
  start: number,
  dur: number,
  curve: EaseFn = EASE.expoOut
): number => {
  if (dur <= 0) return frame >= start ? 1 : 0;
  return curve(clamp01((frame - start) / dur));
};

export const mix = (p: number, a: number, b: number): number => a + (b - a) * p;

export const logScale = (a: number, b: number, p: number): number =>
  Math.exp(Math.log(Math.max(0.01, a)) * (1 - p) + Math.log(Math.max(0.01, b)) * p);

export const springAt = (
  frame: number,
  fps: number,
  start: number,
  config: { mass: number; damping: number; stiffness: number } = SPRING_CFG.card
): number => {
  if (frame <= start) return 0;
  return spring({ frame: frame - start, fps, config });
};

/**
 * Velocity-matched seam wrapper calculation implementing `cut-the-curve` & `motion-doctrine`:
 * - "whip-left": exits -250px (`power4In`) / enters +250px->0 (`power4Out`) with optical blur
 * - "zoom-in": exits growing 1->1.32 (`power4In`) / enters growing 0.72->1 (`expoOut`)
 * - "inverse-zoom": exits shrinking 1->0.78 (`power4In`) / enters shrinking 1.28->1 (`expoOut`)
 */
export type SeamKind = "whip-left" | "zoom-in" | "inverse-zoom";

export interface SeamTransform {
  x: number;
  y: number;
  scale: number;
  blur: number;
  opacity: number;
  chromaPx: number;
}

export function computeSeamTransform(
  frame: number,
  duration: number,
  enterKind: SeamKind | "none",
  exitKind: SeamKind | "none"
): SeamTransform {
  const enterLen = 14;
  const exitLen = 9;

  let x = 0;
  let y = 0;
  let scale = 1;
  let blur = 0;
  let opacity = 1;
  let chromaPx = 0;

  if (enterKind !== "none" && frame < enterLen) {
    const p = clamp01(frame / enterLen);
    const e = EASE.expoOut(p);
    const w = EASE.power4Out(p);
    if (enterKind === "whip-left") {
      x = mix(w, 220, 0);
      blur = mix(w, 12, 0);
      opacity = mix(clamp01(p / 0.55), 0, 1);
      chromaPx = mix(w, 9, 0);
    } else if (enterKind === "zoom-in") {
      scale = logScale(0.84, 1, e);
      blur = mix(e, 14, 0);
      opacity = mix(clamp01(p / 0.6), 0, 1);
      chromaPx = mix(e, 10, 0);
    } else if (enterKind === "inverse-zoom") {
      scale = logScale(1.18, 1, e);
      blur = mix(e, 14, 0);
      opacity = mix(clamp01(p / 0.6), 0, 1);
      chromaPx = mix(e, 8, 0);
    }
  }

  const exitStart = duration - exitLen;
  if (exitKind !== "none" && frame > exitStart) {
    const p = clamp01((frame - exitStart) / exitLen);
    const e = EASE.expoIn(p);
    const w = EASE.power4In(p);
    // Outgoing scene stays full-bleed opaque underneath incoming scene (mathematically zero black-edge flash)
    if (exitKind === "whip-left") {
      x += mix(w, 0, -90);
      scale *= logScale(1, 1.12, w);
      blur = Math.max(blur, mix(w, 0, 12));
      chromaPx = Math.max(chromaPx, mix(w, 0, 8));
    } else if (exitKind === "zoom-in") {
      scale *= logScale(1, 1.18, e);
      blur = Math.max(blur, mix(e, 0, 12));
      chromaPx = Math.max(chromaPx, mix(e, 0, 9));
    } else if (exitKind === "inverse-zoom") {
      scale *= logScale(1, 1.08, e);
      blur = Math.max(blur, mix(e, 0, 12));
      chromaPx = Math.max(chromaPx, mix(e, 0, 7));
    }
  }

  return { x, y, scale, blur, opacity, chromaPx };
}

/** Smooth 120 BPM beat pulse (0..1 sharp hit decaying exponentially every 15 frames @ 30fps). */
export const beatPulse = (globalFrame: number, fps = 30, bpm = 120): number => {
  const beatFrames = (60 / bpm) * fps;
  const phase = (globalFrame % beatFrames) / beatFrames;
  return Math.exp(-phase * 6.5);
};

export const camProgress = (frame: number, total: number, from: number, to: number): number =>
  interpolate(frame, [0, Math.max(1, total)], [from, to], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASE.smoothInOut,
  });
