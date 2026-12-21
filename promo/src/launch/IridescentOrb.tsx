import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { EASINGS, SPRINGS } from "../theme";

export interface IridescentOrbProps {
  size?: number;
  enterFrame?: number;
  energy?: number;
  /** Optional subtle inner SVG mark or glyph. */
  children?: React.ReactNode;
  lightSurface?: boolean;
}

/**
 * Pearlescent multi-hue acoustic voice orb (cyan -> violet -> coral -> warm amber specular rim),
 * reminiscent of modern conversational AI launch heroes. Pure deterministic CSS/SVG transforms.
 */
export const IridescentOrb: React.FC<IridescentOrbProps> = ({
  size = 240,
  enterFrame = 0,
  energy = 1,
  children,
  lightSurface = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const entry = spring({
    frame: Math.max(0, frame - enterFrame),
    fps,
    config: SPRINGS.smooth,
  });

  const opacity = interpolate(frame, [enterFrame, enterFrame + 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.smoothOut,
  });

  const scale = interpolate(entry, [0, 1], [0.78, 1]) * (1 + Math.sin(t * 2.2) * 0.025 * energy);
  const spinA = t * 48;
  const spinB = -t * 32;
  const ripple = (t * 0.6) % 1;
  const rippleScale = interpolate(ripple, [0, 1], [0.96, 1.48]);
  const rippleAlpha = interpolate(ripple, [0, 0.25, 1], [0, 0.36 * energy, 0]);

  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        opacity,
        transform: `scale(${scale.toFixed(4)})`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Wide ambient aura */}
      <div
        style={{
          position: "absolute",
          inset: -size * 0.34,
          borderRadius: "9999px",
          background:
            "radial-gradient(circle, rgba(167, 139, 250, 0.42) 0%, rgba(56, 189, 248, 0.28) 38%, rgba(251, 146, 60, 0.16) 64%, rgba(0,0,0,0) 78%)",
          filter: "blur(32px)",
          opacity: lightSurface ? 0.58 : 0.9,
          pointerEvents: "none",
        }}
      />

      {/* Expanding soft acoustic ripple */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "9999px",
          border: lightSurface
            ? "1.5px solid rgba(99, 102, 241, 0.36)"
            : "1.5px solid rgba(255, 255, 255, 0.42)",
          transform: `scale(${rippleScale.toFixed(3)})`,
          opacity: rippleAlpha,
          pointerEvents: "none",
        }}
      />

      {/* Rotating pearlescent sphere */}
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          borderRadius: "9999px",
          overflow: "hidden",
          boxShadow: lightSurface
            ? "0 28px 72px rgba(99, 102, 241, 0.26), inset 0 2px 14px rgba(255,255,255,0.85)"
            : "0 28px 80px rgba(0, 0, 0, 0.65), 0 0 60px rgba(139, 92, 246, 0.36), inset 0 2px 18px rgba(255,255,255,0.72)",
          background: "linear-gradient(145deg, #e0f2fe 0%, #c4b5fd 46%, #fda4af 78%, #fde68a 100%)",
        }}
      >
        {/* Rotating swirl layer 1 */}
        <div
          style={{
            position: "absolute",
            inset: "-22%",
            borderRadius: "9999px",
            transform: `rotate(${spinA}deg)`,
            background:
              "conic-gradient(from 0deg, rgba(56,189,248,0.85), rgba(167,139,250,0.9), rgba(244,114,182,0.88), rgba(251,146,60,0.78), rgba(255,255,255,0.65), rgba(56,189,248,0.85))",
            filter: "blur(18px)",
            mixBlendMode: "screen",
          }}
        />
        {/* Rotating swirl layer 2 */}
        <div
          style={{
            position: "absolute",
            inset: "-16%",
            borderRadius: "9999px",
            transform: `rotate(${spinB}deg) scale(0.92)`,
            background:
              "radial-gradient(circle at 28% 26%, rgba(255,255,255,0.96) 0%, rgba(165,243,252,0.6) 28%, rgba(139,92,246,0.2) 55%, rgba(244,63,94,0.48) 82%, rgba(251,191,36,0.3) 100%)",
            filter: "blur(14px)",
          }}
        />
        {/* Glass specular top crescent */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "9999px",
            background:
              "radial-gradient(72% 48% at 36% 18%, rgba(255,255,255,0.78) 0%, rgba(255,255,255,0.12) 48%, rgba(255,255,255,0) 72%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "9999px",
            border: "1.5px solid rgba(255,255,255,0.58)",
          }}
        />
        {children && (
          <div
            style={{
              position: "relative",
              zIndex: 2,
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {children}
          </div>
        )}
      </div>
    </div>
  );
};
