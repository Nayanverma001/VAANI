import type { Transition } from "motion/react";

/**
 * Shared spring physics presets for Vaani UI micro-interactions, navigation, and pill morphs.
 */
export const SPRING_SNAPPY: Transition = {
  type: "spring",
  stiffness: 460,
  damping: 32,
  mass: 0.75,
};

export const SPRING_SMOOTH: Transition = {
  type: "spring",
  stiffness: 260,
  damping: 28,
  mass: 0.9,
};

export const SPRING_BOUNCY: Transition = {
  type: "spring",
  stiffness: 380,
  damping: 19,
  mass: 0.8,
};

export const PAGE_TRANSITION = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -4 },
  transition: { duration: 0.14, ease: "easeOut" as const },
};
