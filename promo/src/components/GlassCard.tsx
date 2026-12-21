import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, EASINGS, SPRINGS } from "../theme";

export type GlassCardProps = {
  children: React.ReactNode;
  enterFrame?: number;
  /** Optional subtle 3D initial tilt that glides cleanly toward upright (or target tilt). */
  initialRotateX?: number;
  initialRotateY?: number;
  targetRotateX?: number;
  targetRotateY?: number;
  glowAccent?: boolean;
  borderRadius?: number;
  padding?: number | string;
  style?: React.CSSProperties;
};

/**
 * Obsidian glass surface aligned with Brief Section 4 (blur, 1px translucent rim,
 * scale 0.96 -> 1, 24px rise, deterministic spring entrance).
 */
export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  enterFrame = 0,
  initialRotateX = 5,
  initialRotateY = -3,
  targetRotateX = 0,
  targetRotateY = 0,
  glowAccent = false,
  borderRadius = 24,
  padding = 28,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const progress = spring({
    frame: Math.max(0, frame - enterFrame),
    fps,
    config: SPRINGS.smooth,
  });

  const opacity = interpolate(frame, [enterFrame, enterFrame + 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.smoothOut,
  });

  const scale = interpolate(progress, [0, 1], [0.96, 1]);
  const riseY = interpolate(progress, [0, 1], [24, 0]);
  const rx = interpolate(progress, [0, 1], [initialRotateX, targetRotateX]);
  const ry = interpolate(progress, [0, 1], [initialRotateY, targetRotateY]);

  return (
    <div
      style={{
        position: "relative",
        borderRadius,
        padding,
        background:
          "linear-gradient(180deg, rgba(28, 24, 23, 0.84) 0%, rgba(16, 13, 12, 0.9) 100%)",
        border: `1px solid ${glowAccent ? COLORS.borderAccent : COLORS.borderSubtle}`,
        backdropFilter: "blur(18px)",
        boxShadow: glowAccent
          ? "0 28px 70px rgba(0, 0, 0, 0.65), 0 0 42px rgba(225, 29, 72, 0.14), inset 0 1px 0 rgba(245, 241, 234, 0.12)"
          : "0 24px 60px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(245, 241, 234, 0.08)",
        opacity,
        transform: `perspective(1400px) translate3d(0, ${riseY.toFixed(2)}px, 0) scale(${scale.toFixed(4)}) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`,
        transformStyle: "preserve-3d",
        ...style,
      }}
    >
      {children}
    </div>
  );
};
