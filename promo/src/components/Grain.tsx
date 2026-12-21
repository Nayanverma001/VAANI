import React, { useId } from "react";
import { AbsoluteFill } from "remotion";

export interface GrainProps {
  /** Subtle grain strength (0.03 - 0.04 recommended to prevent dark gradient banding). */
  opacity?: number;
}

/**
 * Deterministic SVG fractal noise overlay (~3.5% default).
 * Prevents 8-bit macroblocking/banding across near-black and deep crimson gradients
 * without frame-to-frame temporal flicker.
 */
export const Grain: React.FC<GrainProps> = ({ opacity = 0.035 }) => {
  const filterId = useId();
  return (
    <AbsoluteFill
      style={{
        opacity,
        mixBlendMode: "overlay",
        pointerEvents: "none",
      }}
    >
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <filter id={filterId} x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.76"
              numOctaves={3}
              seed={7}
              stitchTiles="stitch"
              result="noise"
            />
            <feColorMatrix type="saturate" values="0" in="noise" result="monoNoise" />
          </filter>
        </defs>
        <rect width="1000" height="1000" filter={`url(#${filterId})`} />
      </svg>
    </AbsoluteFill>
  );
};
