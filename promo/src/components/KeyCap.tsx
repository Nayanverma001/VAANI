import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, EASINGS, FONTS, SPRINGS } from "../theme";

export type KeyCapProps = {
  label: string;
  caption?: string;
  enterFrame?: number;
  pressFrame?: number;
  releaseFrame?: number;
  width?: number;
  height?: number;
};

/**
 * Tactile dark keycap with physical press travel, rim illumination, and subtle ambient aura.
 */
export const KeyCap: React.FC<KeyCapProps> = ({
  label,
  caption,
  enterFrame = 0,
  pressFrame = 22,
  releaseFrame = 88,
  width = 276,
  height = 96,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const appear = spring({
    frame: Math.max(0, frame - enterFrame),
    fps,
    config: SPRINGS.smooth,
  });

  const down = spring({
    frame: Math.max(0, frame - pressFrame),
    fps,
    config: SPRINGS.snappy,
  });

  const up =
    releaseFrame > pressFrame
      ? spring({
          frame: Math.max(0, frame - releaseFrame),
          fps,
          config: SPRINGS.snappy,
        })
      : 0;

  const pressedAmount = Math.max(0, Math.min(1, down - up));
  const opacity = interpolate(frame, [enterFrame, enterFrame + 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.smoothOut,
  });

  const baseScale = interpolate(appear, [0, 1], [0.92, 1]);
  const baseY = interpolate(appear, [0, 1], [20, 0]);
  const keyTravelY = pressedAmount * 7;

  return (
    <div
      style={{
        position: "relative",
        width,
        height: height + 14,
        opacity,
        transform: `translate3d(0, ${baseY.toFixed(2)}px, 0) scale(${baseScale.toFixed(4)})`,
      }}
    >
      {/* Underglow blooming when pressed */}
      <div
        style={{
          position: "absolute",
          inset: -24,
          borderRadius: 36,
          background:
            "radial-gradient(circle, rgba(225, 29, 72, 0.48) 0%, rgba(217, 119, 6, 0.22) 48%, rgba(12, 10, 9, 0) 75%)",
          filter: "blur(18px)",
          opacity: 0.12 + pressedAmount * 0.88,
          transform: `scale(${(0.94 + pressedAmount * 0.1).toFixed(3)})`,
          pointerEvents: "none",
        }}
      />

      {/* Recessed chassis well */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: height + 2,
          borderRadius: 22,
          background: "#070606",
          border: `1px solid ${pressedAmount > 0.2 ? "rgba(225, 29, 72, 0.46)" : COLORS.borderSubtle}`,
          boxShadow: "0 20px 44px rgba(0, 0, 0, 0.72)",
        }}
      />

      {/* Articulated keycap top */}
      <div
        style={{
          position: "absolute",
          left: 3,
          right: 3,
          top: 0,
          height,
          borderRadius: 19,
          transform: `translate3d(0, ${keyTravelY.toFixed(2)}px, 0)`,
          background:
            pressedAmount > 0.2
              ? "linear-gradient(180deg, rgba(46, 20, 25, 0.98) 0%, rgba(24, 15, 16, 0.98) 100%)"
              : "linear-gradient(180deg, rgba(35, 31, 30, 0.98) 0%, rgba(20, 17, 16, 0.98) 100%)",
          border: `1px solid ${
            pressedAmount > 0.2 ? "rgba(245, 158, 11, 0.52)" : "rgba(245, 241, 234, 0.16)"
          }`,
          boxShadow:
            pressedAmount > 0.2
              ? "inset 0 1px 0 rgba(245, 158, 11, 0.35), 0 0 24px rgba(225, 29, 72, 0.32)"
              : "inset 0 1px 0 rgba(245, 241, 234, 0.2)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 3,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontFamily: FONTS.display,
            fontSize: 30,
            fontWeight: 600,
            letterSpacing: "-0.02em",
            color: pressedAmount > 0.2 ? COLORS.textPrimary : "rgba(245, 241, 234, 0.9)",
          }}
        >
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: 999,
              backgroundColor: pressedAmount > 0.2 ? COLORS.crimson : "rgba(245, 241, 234, 0.3)",
              boxShadow:
                pressedAmount > 0.2 ? `0 0 14px ${COLORS.crimson}` : undefined,
            }}
          />
          {label}
        </div>
        {caption && (
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 16,
              fontWeight: 500,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: pressedAmount > 0.2 ? COLORS.amberWarm : COLORS.textMuted,
            }}
          >
            {caption}
          </div>
        )}
      </div>
    </div>
  );
};
