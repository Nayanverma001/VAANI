import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, EASINGS } from "../theme";

export interface GlowHorizonProps {
  /** Base brightness multiplier for the horizon glow (defaults to 1). */
  intensity?: number;
  /** Number of frames from composition start for initial fade-in. */
  fadeInFrames?: number;
}

/**
 * Obsidian atmosphere with a bottom-anchored Signal Crimson to warm amber horizon.
 * Stays within 30-40% of frame height with a slow deterministic breath driven by frame.
 */
export const GlowHorizon: React.FC<GlowHorizonProps> = ({
  intensity = 1,
  fadeInFrames = 26,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const seconds = frame / fps;

  const entry =
    fadeInFrames > 0
      ? interpolate(frame, [0, fadeInFrames], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: EASINGS.smoothOut,
        })
      : 1;

  // Slow calm breath (~0.28 Hz) so light settles gently without strobe or flicker.
  const breath = 0.5 + 0.5 * Math.sin(seconds * 1.45 - Math.PI / 2);
  const lateralDriftPx = Math.sin(seconds * 0.72) * 38;
  const glowAlpha = Math.min(1, entry * intensity * (0.86 + breath * 0.14));

  const primaryOpacity = 0.52 * glowAlpha;
  const amberOpacity = 0.28 * glowAlpha;
  const rimOpacity = 0.64 * glowAlpha;

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(180deg, ${COLORS.obsidianTopLift} 0%, ${COLORS.obsidian} 42%, ${COLORS.obsidian} 100%)`,
        overflow: "hidden",
      }}
    >
      {/* Subtle cool skylight falloff near top center */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(65% 32% at 50% 0%, rgba(245, 241, 234, 0.032) 0%, rgba(12, 10, 9, 0) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Amber atmospheric upper apron (bounded strictly within lower 38% of frame) */}
      <div
        style={{
          position: "absolute",
          left: "-12%",
          right: "-12%",
          bottom: 0,
          height: `${34 + breath * 3.5}%`,
          transform: `translate3d(${lateralDriftPx * 0.6}px, 0, 0)`,
          background: `radial-gradient(72% 95% at 50% 106%, rgba(217, 119, 6, ${amberOpacity.toFixed(3)}) 0%, rgba(225, 29, 72, ${(amberOpacity * 0.42).toFixed(3)}) 44%, rgba(12, 10, 9, 0) 100%)`,
          pointerEvents: "none",
        }}
      />

      {/* Signal Crimson focal horizon bloom anchored at bottom edge */}
      <div
        style={{
          position: "absolute",
          left: "-10%",
          right: "-10%",
          bottom: 0,
          height: `${27 + breath * 2.8}%`,
          transform: `translate3d(${-lateralDriftPx * 0.4}px, 0, 0)`,
          background: `radial-gradient(64% 92% at 50% 108%, rgba(225, 29, 72, ${primaryOpacity.toFixed(3)}) 0%, rgba(217, 119, 6, ${(primaryOpacity * 0.45).toFixed(3)}) 38%, rgba(136, 19, 55, ${(primaryOpacity * 0.14).toFixed(3)}) 66%, rgba(12, 10, 9, 0) 100%)`,
          pointerEvents: "none",
        }}
      />

      {/* Soft warm core highlight kissing bottom edge */}
      <div
        style={{
          position: "absolute",
          left: "8%",
          right: "8%",
          bottom: "-4%",
          height: "14%",
          background: `radial-gradient(58% 90% at 50% 100%, rgba(245, 158, 11, ${(rimOpacity * 0.34).toFixed(3)}) 0%, rgba(225, 29, 72, ${(rimOpacity * 0.48).toFixed(3)}) 45%, rgba(12, 10, 9, 0) 100%)`,
          filter: "blur(18px)",
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};
