import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { EASINGS, SAFE_16X9, SAFE_9X16 } from "../theme";

export type LayoutMode = "vertical" | "wide";

export type StageFrameProps = {
  layout: LayoutMode;
  durationInFrames: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
};

/**
 * Shared safe-zone container with continuous calm camera push-in (1.00 -> 1.04)
 * adapted seamlessly for both 9:16 mobile Reels and 16:9 widescreen desktop cuts.
 */
export const StageFrame: React.FC<StageFrameProps> = ({
  layout,
  durationInFrames,
  children,
  style,
}) => {
  const frame = useCurrentFrame();
  const safe = layout === "vertical" ? SAFE_9X16 : SAFE_16X9;

  const pushScale = interpolate(frame, [0, durationInFrames], [1, 1.036], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.smoothOut,
  });

  return (
    <AbsoluteFill
      style={{
        transform: `scale(${pushScale.toFixed(4)})`,
        transformOrigin: "50% 48%",
        paddingLeft: safe.left,
        paddingRight: safe.right,
        paddingTop: safe.top,
        paddingBottom: safe.bottom,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        ...style,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};
