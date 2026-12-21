import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { COLORS, EASINGS } from "../theme";

export type CursorWaypoint = {
  frame: number;
  x: number;
  y: number;
  /** Optional click pulse fired right when cursor settles on this waypoint. */
  click?: boolean;
};

export type CursorProps = {
  waypoints: readonly CursorWaypoint[];
  size?: number;
};

/**
 * Clean vector pointer moving along eased quadratic curves (never linear straight jumps)
 * with subtle click compression and expanding crimson-amber ripples.
 */
export const Cursor: React.FC<CursorProps> = ({ waypoints, size = 34 }) => {
  const frame = useCurrentFrame();
  if (waypoints.length === 0) return null;

  const first = waypoints[0];
  const last = waypoints[waypoints.length - 1];

  const fadeOpacity = interpolate(
    frame,
    [first.frame, first.frame + 8, Math.max(first.frame + 12, last.frame + 14), last.frame + 24],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  let x = first.x;
  let y = first.y;

  if (frame >= last.frame) {
    x = last.x;
    y = last.y;
  } else {
    for (let i = 0; i < waypoints.length - 1; i++) {
      const a = waypoints[i];
      const b = waypoints[i + 1];
      if (frame >= a.frame && frame <= b.frame) {
        const rawT = interpolate(frame, [a.frame, b.frame], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: EASINGS.unslop,
        });
        // Quadratic Bezier arc perpendicular to chord so cursor sweeps organically.
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const arcOffset = Math.min(54, Math.hypot(dx, dy) * 0.22) * (i % 2 === 0 ? -1 : 1);
        const cx = (a.x + b.x) / 2 - (dy === 0 ? 0 : Math.sign(dy) * arcOffset * 0.35);
        const cy = (a.y + b.y) / 2 + arcOffset;
        const inv = 1 - rawT;
        x = inv * inv * a.x + 2 * inv * rawT * cx + rawT * rawT * b.x;
        y = inv * inv * a.y + 2 * inv * rawT * cy + rawT * rawT * b.y;
        break;
      }
    }
  }

  let pressScale = 1;
  const activeRipples: Array<{ key: number; x: number; y: number; radius: number; opacity: number }> = [];

  for (const wp of waypoints) {
    if (!wp.click) continue;
    const dt = frame - wp.frame;
    if (dt >= 0 && dt <= 18) {
      const squeeze = dt <= 5 ? interpolate(dt, [0, 3, 5], [1, 0.84, 1]) : 1;
      pressScale = Math.min(pressScale, squeeze);
      const radius = interpolate(dt, [0, 16], [6, 46], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: EASINGS.smoothOut,
      });
      const rippleAlpha = interpolate(dt, [0, 4, 16], [0.85, 0.65, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
      activeRipples.push({
        key: wp.frame,
        x: wp.x,
        y: wp.y,
        radius,
        opacity: rippleAlpha,
      });
    }
  }

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 40 }}>
      {activeRipples.map((r) => (
        <div
          key={r.key}
          style={{
            position: "absolute",
            left: r.x - r.radius,
            top: r.y - r.radius,
            width: r.radius * 2,
            height: r.radius * 2,
            borderRadius: "9999px",
            border: `2px solid ${COLORS.amberWarm}`,
            boxShadow: `0 0 18px rgba(225, 29, 72, 0.55)`,
            opacity: r.opacity,
          }}
        />
      ))}

      <div
        style={{
          position: "absolute",
          left: x,
          top: y,
          opacity: fadeOpacity,
          transform: `scale(${pressScale.toFixed(3)})`,
          transformOrigin: "4px 4px",
          filter: "drop-shadow(0 8px 16px rgba(0, 0, 0, 0.65))",
        }}
      >
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
          <path
            d="M4.5 3.5L22.5 12.2L14.5 14.8L11.8 22.8L4.5 3.5Z"
            fill={COLORS.textPrimary}
            stroke="#0c0a09"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
};
