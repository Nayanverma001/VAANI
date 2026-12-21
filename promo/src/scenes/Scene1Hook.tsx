import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { KineticMorph } from "../components/KineticText";
import { LayoutMode, StageFrame } from "../components/StageFrame";
import { COLORS, EASINGS, FONTS } from "../theme";

export type Scene1HookProps = {
  layout: LayoutMode;
};

const FRICTION_CARDS: ReadonlyArray<{
  label: string;
  x9: number;
  y9: number;
  x16: number;
  y16: number;
  driftX: number;
  driftY: number;
}> = [
  {
    label: "Switch keyboard again?",
    x9: 110,
    y9: 340,
    x16: 220,
    y16: 180,
    driftX: -28,
    driftY: -22,
  },
  {
    label: "2,000-word free cap reached",
    x9: 520,
    y9: 420,
    x16: 1280,
    y16: 200,
    driftX: 30,
    driftY: -18,
  },
  {
    label: "How do I say this politely?",
    x9: 120,
    y9: 1320,
    x16: 240,
    y16: 780,
    driftX: -24,
    driftY: 24,
  },
  {
    label: "Rewrite Hinglish cleanly...",
    x9: 540,
    y9: 1260,
    x16: 1260,
    y16: 760,
    driftX: 26,
    driftY: 20,
  },
];

/**
 * Scene 1 (0.0s - 2.8s · 84 frames): Logo-free hook.
 * Floating friction whispers dissolve as "You think in Hindi." morphs into "You write in English."
 */
export const Scene1Hook: React.FC<Scene1HookProps> = ({ layout }) => {
  const frame = useCurrentFrame();
  const morphFrame = 36;
  const isWide = layout === "wide";

  const cardsOpacity = interpolate(frame, [2, 12, 30, 44], [0, 0.72, 0.56, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.smoothOut,
  });

  const chipAOpacity =
    interpolate(frame, [8, 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
    (1 - interpolate(frame, [morphFrame, morphFrame + 9], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));

  const chipBOpacity = interpolate(frame, [morphFrame + 7, morphFrame + 18], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.unslop,
  });

  return (
    <AbsoluteFill>
      {/* Drifting shallow-DOF background friction cards that clear away as the solution lands */}
      {FRICTION_CARDS.map((card, i) => {
        const travel = interpolate(frame, [0, 48], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: EASINGS.smoothOut,
        });
        const left = (isWide ? card.x16 : card.x9) + card.driftX * travel;
        const top = (isWide ? card.y16 : card.y9) + card.driftY * travel;
        return (
          <div
            key={card.label}
            style={{
              position: "absolute",
              left,
              top,
              padding: "12px 20px",
              borderRadius: 16,
              backgroundColor: "rgba(22, 18, 18, 0.65)",
              border: `1px solid ${COLORS.borderSubtle}`,
              fontFamily: FONTS.display,
              fontSize: isWide ? 22 : 20,
              fontWeight: 500,
              color: COLORS.textSecondary,
              opacity: cardsOpacity * (1 - i * 0.06),
              filter: `blur(${(0.6 + travel * 4.5).toFixed(1)}px)`,
              pointerEvents: "none",
            }}
          >
            {card.label}
          </div>
        );
      })}

      <StageFrame layout={layout} durationInFrames={84}>
        <KineticMorph
          linesA={["You think", "in Hindi."]}
          linesB={["You write", "in English."]}
          startFrame={4}
          morphFrame={morphFrame}
          fontSize={isWide ? 104 : 100}
          accentWordB="English."
        />

        <div
          style={{
            marginTop: 44,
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
              opacity: chipAOpacity,
              padding: "10px 26px",
              borderRadius: 999,
              backgroundColor: COLORS.surfacePill,
              border: `1px solid ${COLORS.borderSubtle}`,
              backdropFilter: "blur(14px)",
              fontFamily: FONTS.devanagari,
              fontSize: 27,
              fontWeight: 600,
              color: COLORS.textSecondary,
            }}
          >
            · हिन्दी
          </div>

          <div
            style={{
              gridArea: "1 / 1",
              opacity: chipBOpacity,
              padding: "10px 26px",
              borderRadius: 999,
              backgroundColor: COLORS.surfacePill,
              border: `1px solid ${COLORS.borderAccent}`,
              backdropFilter: "blur(14px)",
              boxShadow: "0 12px 30px rgba(225, 29, 72, 0.16)",
              fontFamily: FONTS.display,
              fontSize: 27,
              fontWeight: 500,
              color: COLORS.textPrimary,
            }}
          >
            हिन्दी → English
          </div>
        </div>
      </StageFrame>
    </AbsoluteFill>
  );
};
