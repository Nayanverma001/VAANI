import type { Transition, Variants } from "motion/react";

/**
 * Shared unslop easing curve and calibrated calm springs for Vaani UI transitions.
 */
export const UNSLOP_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const SPRING_SNAPPY: Transition = {
  duration: 0.16,
  ease: UNSLOP_EASE,
};

export const SPRING_SMOOTH: Transition = {
  duration: 0.24,
  ease: UNSLOP_EASE,
};

export const SPRING_BOUNCY: Transition = {
  type: "spring",
  stiffness: 360,
  damping: 30,
  mass: 0.78,
};

export const PAGE_TRANSITION = {
  initial: { opacity: 0, y: 12, scale: 0.99 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -8, scale: 0.99 },
  transition: { duration: 0.24, ease: UNSLOP_EASE },
};

/**
 * Directional orbital slide matching horizontal Arc navigation without two-tab overlap.
 */
export const TAB_VARIANTS: Variants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 40 : -40,
    scale: 0.98,
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: {
      type: "spring",
      stiffness: 420,
      damping: 32,
      mass: 0.68,
    },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -28 : 28,
    scale: 0.985,
    transition: {
      duration: 0.11,
      ease: UNSLOP_EASE,
    },
  }),
};
