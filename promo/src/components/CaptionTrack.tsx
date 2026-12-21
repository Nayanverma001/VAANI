import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { COLORS, EASINGS, FONTS } from "../theme";

export type CaptionTrackProps = {
  text: string;
  accent?: string;
  enterFrame?: number;
};

/**
 * Clean muted-first caption badge anchored safely above the bottom overlay margin.
 */
export const CaptionTrack: React.FC<CaptionTrackProps> = ({
  text,
  accent,
  enterFrame = 4,
}) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [enterFrame, enterFrame + 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.smoothOut,
  });
  const y = interpolate(opacity, [0, 1], [8, 0]);

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 12,
        padding: "10px 24px",
        borderRadius: 999,
        backgroundColor: COLORS.surfacePill,
        border: `1px solid ${COLORS.borderSubtle}`,
        backdropFilter: "blur(14px)",
        opacity,
        transform: `translate3d(0, ${y.toFixed(1)}px, 0)`,
      }}
    >
      {accent && (
        <span
          style={{
            fontFamily: FONTS.display,
            fontSize: 22,
            fontWeight: 600,
            color: COLORS.amberWarm,
          }}
        >
          {accent}
        </span>
      )}
      <span
        style={{
          fontFamily: FONTS.display,
          fontSize: 22,
          fontWeight: 500,
          color: COLORS.textSecondary,
        }}
      >
        {text}
      </span>
    </div>
  );
};
