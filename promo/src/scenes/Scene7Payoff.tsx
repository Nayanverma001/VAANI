import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { CaptionTrack } from "../components/CaptionTrack";
import { KineticText } from "../components/KineticText";
import { LayoutMode, StageFrame } from "../components/StageFrame";
import { VaaniOrb } from "../components/VaaniOrb";
import { EASINGS } from "../theme";

export type Scene7PayoffProps = {
  layout: LayoutMode;
};

/**
 * Scene 7 (24.4s - 26.2s · 54 frames): Emotional payoff resolve.
 * Orb pulses once cleanly ahead of the final brand end card.
 */
export const Scene7Payoff: React.FC<Scene7PayoffProps> = ({ layout }) => {
  const frame = useCurrentFrame();
  const isWide = layout === "wide";
  const pulse = interpolate(frame, [0, 20, 54], [0.95, 1.45, 1.05], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.smoothOut,
  });

  return (
    <StageFrame layout={layout} durationInFrames={54}>
      <div style={{ marginBottom: isWide ? 44 : 64 }}>
        <VaaniOrb
          size={isWide ? 210 : 204}
          enterFrame={0}
          active
          showMark={false}
          energy={pulse}
        />
      </div>

      <KineticText
        lines={["Your voice.", "Every language."]}
        startFrame={4}
        fontSize={isWide ? 94 : 92}
        accentWord="language."
      />

      <div style={{ marginTop: 42 }}>
        <CaptionTrack
          accent="Zero typing"
          text="Speak freely in your own studio"
          enterFrame={12}
        />
      </div>
    </StageFrame>
  );
};
