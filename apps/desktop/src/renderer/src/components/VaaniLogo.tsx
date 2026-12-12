import { useEffect, useId, useRef } from "react";
import { animate, stagger, svg } from "animejs";

interface VaaniLogoProps {
  size?: number;
  animateDraw?: boolean;
  triggerKey?: number;
  className?: string;
}

/**
 * Vaani "Shiro-Wave" mark (Concept A): blends a Devanagari shirorekha bar
 * with three acoustic wave strokes and a typing cursor terminal.
 * Uses anime.js exclusively for SVG stroke draw-on and stagger sequences.
 */
export function VaaniLogo({
  size = 36,
  animateDraw = true,
  triggerKey = 0,
  className = "",
}: VaaniLogoProps) {
  const rootRef = useRef<SVGSVGElement | null>(null);
  const strokeClass = `vaani-stroke-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  useEffect(() => {
    if (!animateDraw || !rootRef.current) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const targets = rootRef.current.querySelectorAll(`.${strokeClass}`);
    if (targets.length === 0) return;

    const drawables = svg.createDrawable(targets);
    const anim = animate(drawables, {
      draw: ["0 0", "0 1"],
      ease: "inOutCubic",
      duration: 720,
      delay: stagger(95),
    });

    return () => {
      anim.pause();
    };
  }, [animateDraw, strokeClass, triggerKey]);

  return (
    <svg
      ref={rootRef}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-label="Vaani logo"
    >
      <rect
        width="64"
        height="64"
        rx="16"
        style={{ fill: "var(--surface-2)" }}
      />
      <rect
        x="0.75"
        y="0.75"
        width="62.5"
        height="62.5"
        rx="15.25"
        style={{ stroke: "var(--border-subtle)" }}
        strokeWidth="1.5"
      />
      {/* Devanagari shirorekha top bar curving down */}
      <path
        className={strokeClass}
        d="M16 19H44.5C47 19 49 21 49 23.5V27"
        style={{ stroke: "var(--text)" }}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Voice bowl curve */}
      <path
        className={strokeClass}
        d="M22 19V34C22 41.2 27.4 46 33.8 46C38.6 46 42.4 43.2 44.5 39"
        style={{ stroke: "var(--accent)" }}
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      {/* Acoustic wave stems */}
      <path
        className={strokeClass}
        d="M31 27V37"
        style={{ stroke: "var(--accent)" }}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        className={strokeClass}
        d="M38 24.5V39.5"
        style={{ stroke: "var(--text)" }}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        className={strokeClass}
        d="M49 34V45.5"
        style={{ stroke: "var(--accent-2)" }}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
