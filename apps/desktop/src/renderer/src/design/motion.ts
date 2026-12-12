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
    y: direction >= 0 ? 30 : -30,
    scale: 0.92,
    rotateX: direction >= 0 ? -7 : 7,
    skewX: direction >= 0 ? 2 : -2,
    filter: "blur(8px) brightness(1.12)",
    clipPath: "polygon(5% 8%, 95% 2%, 96% 92%, 4% 98%)",
  }),
  center: {
    opacity: 1,
    y: 0,
    scale: 1,
    rotateX: 0,
    skewX: 0,
    filter: "blur(0px) brightness(1)",
    clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
    transition: {
      duration: 0.5,
      ease: [0.19, 1, 0.22, 1],
    },
  },
  exit: (direction: number) => ({
    opacity: 0,
    y: direction >= 0 ? -24 : 24,
    scale: 0.9,
    rotateX: direction >= 0 ? 7 : -7,
    skewX: direction >= 0 ? -3 : 3,
    filter: "blur(8px) brightness(1.22)",
    clipPath: "polygon(11% 13%, 89% 5%, 84% 87%, 16% 95%)",
    transition: {
      duration: 0.28,
      ease: [0.55, 0.06, 0.68, 0.19],
    },
  }),
};
