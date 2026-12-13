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
  stiffness: 340,
  damping: 30,
  mass: 0.8,
};

export const PAGE_TRANSITION = {
  initial: { opacity: 0, y: 12, scale: 0.99 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -8, scale: 0.99 },
  transition: { duration: 0.24, ease: UNSLOP_EASE },
};

export const TAB_VARIANTS: Variants = {
  enter: (direction: number) => ({
    opacity: 0,
    y: direction >= 0 ? 18 : -18,
    scale: 0.975,
  }),
  center: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: "spring",
      stiffness: 410,
      damping: 30,
      mass: 0.72,
    },
  },
  exit: (direction: number) => ({
    opacity: 0,
    y: direction >= 0 ? -12 : 12,
    scale: 0.985,
    transition: {
      duration: 0.14,
      ease: UNSLOP_EASE,
    },
  }),
};
