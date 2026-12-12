import type { Transition } from "motion/react";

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
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -4 },
  transition: { duration: 0.14, ease: UNSLOP_EASE },
};
