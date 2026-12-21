import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { GlowHorizon } from "../components/GlowHorizon";
import { Grain } from "../components/Grain";
import { KineticMorph } from "../components/KineticText";
import { VaaniOrb } from "../components/VaaniOrb";
import { COLORS, EASINGS, FONTS, SAFE_9X16 } from "../theme";

export type Phase1StyleTestProps = {
  /** Outgoing hook lines (kept <= 2 lines, <= 6 words per line). */
  linesA: [string, string];
  /** Incoming morphed lines rendered at the same focal slot. */
  linesB: [string, string];
};

/**
 * Phase 1 Skeleton & Style Test (5s / 150 frames @ 30fps, 1080x1920).
 * Validates Obsidian palette, crimson-amber bottom horizon glow, film grain,
 * Vaani orb presence, Instrument Sans + Devanagari typography, and word-blur morph.
 */
export const Phase1StyleTest: React.FC<Phase1StyleTestProps> = ({ linesA, linesB }) => {
  const frame = useCurrentFrame();
  const morphFrame = 66; // 2.2s

  const cameraScale = interpolate(frame, [0, 150], [1, 1.04], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.smoothOut,
  });

  // Pure typography + horizon in the opening 2.2s (no logo-first intro), then orb blooms cleanly.
  const orbShiftY = interpolate(frame, [morphFrame - 2, morphFrame + 24], [18, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.smoothOut,
  });
  const textBalanceY = interpolate(frame, [morphFrame - 2, morphFrame + 24], [-86, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.smoothOut,
  });

  // Subtle bridge chip crossfade proving Devanagari (Noto Sans Devanagari) rasterization cleanly.
  const phaseAOpacity =
    interpolate(frame, [10, 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
    (1 - interpolate(frame, [morphFrame, morphFrame + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));

  const phaseBOpacity = interpolate(frame, [morphFrame + 6, morphFrame + 18], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.unslop,
  });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.obsidian, overflow: "hidden" }}>
      {/* Layer 1: Breathing Obsidian + Signal Crimson / Amber Horizon */}
      <GlowHorizon intensity={1} fadeInFrames={24} />

      {/* Layer 2: Safe-zone focal stage with gentle 1.00 -> 1.04 camera push-in */}
      <AbsoluteFill
        style={{
          transform: `scale(${cameraScale.toFixed(4)})`,
          transformOrigin: "50% 48%",
          paddingLeft: SAFE_9X16.left,
          paddingRight: SAFE_9X16.right,
          paddingTop: SAFE_9X16.top,
          paddingBottom: SAFE_9X16.bottom,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {/* Focal 1: Sleek obsidian-amber Vaani orb emerges after opening hook (no logo-first intro) */}
        <div
          style={{
            marginBottom: 76,
            transform: `translate3d(0, ${orbShiftY.toFixed(1)}px, 0)`,
          }}
        >
          <VaaniOrb size={184} enterFrame={morphFrame - 2} active showMark={false} energy={1} />
        </div>

        {/* Focal 2: Kinetic word-blur morph locked inside central safe area */}
        <div
          style={{
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            transform: `translate3d(0, ${textBalanceY.toFixed(1)}px, 0)`,
          }}
        >
          <KineticMorph
            linesA={linesA}
            linesB={linesB}
            startFrame={6}
            morphFrame={morphFrame}
            fontSize={100}
            accentWordB="English."
            textAlign="center"
          />

          {/* Subtle dual-script proof chip beneath headline (60% muted warm white + Devanagari) */}
          <div
            style={{
              marginTop: 48,
              position: "relative",
              height: 54,
              minWidth: 280,
              display: "grid",
              placeItems: "center",
            }}
          >
            <div
              style={{
                gridArea: "1 / 1",
                opacity: phaseAOpacity,
                transform: `translate3d(0, ${interpolate(phaseAOpacity, [0, 1], [6, 0]).toFixed(1)}px, 0)`,
                padding: "10px 26px",
                borderRadius: 999,
                backgroundColor: COLORS.surfacePill,
                border: `1px solid ${COLORS.borderSubtle}`,
                backdropFilter: "blur(14px)",
                boxShadow: "0 12px 32px rgba(0, 0, 0, 0.35)",
                display: "flex",
                alignItems: "center",
                gap: 12,
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 999,
                  backgroundColor: COLORS.textSecondary,
                }}
              />
              <span
                style={{
                  fontFamily: FONTS.devanagari,
                  fontSize: 28,
                  fontWeight: 600,
                  color: COLORS.textSecondary,
                  letterSpacing: "-0.01em",
                }}
              >
                हिन्दी
              </span>
            </div>

            <div
              style={{
                gridArea: "1 / 1",
                opacity: phaseBOpacity,
                transform: `translate3d(0, ${interpolate(phaseBOpacity, [0, 1], [6, 0]).toFixed(1)}px, 0)`,
                padding: "10px 26px",
                borderRadius: 999,
                backgroundColor: COLORS.surfacePill,
                border: `1px solid ${COLORS.borderAccent}`,
                backdropFilter: "blur(14px)",
                boxShadow: "0 12px 32px rgba(225, 29, 72, 0.14)",
                display: "flex",
                alignItems: "center",
                gap: 12,
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 999,
                  backgroundColor: COLORS.crimson,
                }}
              />
              <span
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 28,
                  fontWeight: 500,
                  color: COLORS.textSecondary,
                  letterSpacing: "-0.015em",
                }}
              >
                हिन्दी → English
              </span>
            </div>
          </div>
        </div>
      </AbsoluteFill>

      {/* Layer 3: Film grain preventing dark crimson gradient banding */}
      <Grain opacity={0.036} />
    </AbsoluteFill>
  );
};
