import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { EASE, computeSeamTransform, mix, type SeamKind } from "./motion";

export interface CinemaSceneShellProps {
  duration: number;
  enter?: SeamKind | "none";
  exit?: SeamKind | "none";
  children: React.ReactNode;
}

/**
 * Wraps each scene with velocity-matched seams (`cut-the-curve` / `zoom-through` / `inverse-zoom`),
 * optical wrapper blur, and peak-frame chromatic aberration micro-flash on transitions.
 */
export const CinemaSceneShell: React.FC<CinemaSceneShellProps> = ({
  duration,
  enter = "whip-left",
  exit = "whip-left",
  children,
}) => {
  const frame = useCurrentFrame();
  const s = computeSeamTransform(frame, duration, enter, exit);

  return (
    <AbsoluteFill
      style={{
        overflow: "hidden",
        opacity: s.opacity,
        transform: `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0) scale(${s.scale.toFixed(4)})`,
        filter: s.blur > 0.25 ? `blur(${s.blur.toFixed(2)}px)` : undefined,
        willChange: "transform, opacity, filter",
      }}
    >
      {children}
      {/* Subtle chromatic radial sheen flash right at peak cut velocity */}
      {s.chromaPx > 1.2 && (
        <AbsoluteFill
          style={{
            pointerEvents: "none",
            background: `linear-gradient(90deg, rgba(56,189,248,${(s.chromaPx * 0.018).toFixed(3)}) 0%, rgba(255,255,255,0) 24%, rgba(255,255,255,0) 76%, rgba(251,113,133,${(s.chromaPx * 0.02).toFixed(3)}) 100%)`,
            mixBlendMode: "screen",
          }}
        />
      )}
    </AbsoluteFill>
  );
};

export interface OversizedCursorWaypoint {
  frame: number;
  x: number;
  y: number;
  click?: boolean;
}

/**
 * House-style oversized macOS cursor (`oversized-cursor` skill):
 * enters physically from off-screen, tip-targets (`21% 14%`), asymmetric 1:2 click squash,
 * expanding ripple ring, and physical exit off-frame (never opacity fade-in-place).
 */
export const OversizedCursor: React.FC<{
  waypoints: readonly OversizedCursorWaypoint[];
  size?: number;
}> = ({ waypoints, size = 108 }) => {
  const frame = useCurrentFrame();
  if (waypoints.length === 0) return null;

  const first = waypoints[0]!;
  const last = waypoints[waypoints.length - 1]!;
  if (frame < first.frame || frame > last.frame + 12) return null;

  let x = first.x;
  let y = first.y;
  if (frame >= last.frame) {
    x = last.x;
    y = last.y;
  } else {
    for (let i = 0; i < waypoints.length - 1; i++) {
      const a = waypoints[i]!;
      const b = waypoints[i + 1]!;
      if (frame >= a.frame && frame <= b.frame) {
        const t = (frame - a.frame) / Math.max(1, b.frame - a.frame);
        const e = i === 0 ? EASE.expoOut(t) : EASE.smoothInOut(t);
        x = mix(e, a.x, b.x);
        y = mix(e, a.y, b.y) - Math.sin(t * Math.PI) * 28;
        break;
      }
    }
  }

  let pressScale = 1;
  const ripples: Array<{ k: number; x: number; y: number; r: number; o: number }> = [];
  for (const wp of waypoints) {
    if (!wp.click) continue;
    const dt = frame - wp.frame;
    if (dt >= 0 && dt <= 16) {
      if (dt <= 3) pressScale = Math.min(pressScale, mix(dt / 3, 1, 0.82));
      else if (dt <= 9) pressScale = Math.min(pressScale, mix((dt - 3) / 6, 0.82, 1));
      const p = dt / 16;
      ripples.push({
        k: wp.frame,
        x: wp.x,
        y: wp.y,
        r: mix(EASE.expoOut(p), 12, 74),
        o: mix(p, 0.9, 0),
      });
    }
  }

  return (
    <AbsoluteFill style={{ pointerEvents: "none", zIndex: 60 }}>
      {ripples.map((r) => (
        <div
          key={r.k}
          style={{
            position: "absolute",
            left: r.x - r.r,
            top: r.y - r.r,
            width: r.r * 2,
            height: r.r * 2,
            borderRadius: "9999px",
            border: "3px solid rgba(255,255,255,0.9)",
            boxShadow: "0 0 28px rgba(251,191,36,0.7)",
            opacity: r.o,
          }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          left: x - size * 0.21,
          top: y - size * 0.14,
          width: size,
          height: size,
          transformOrigin: "21% 14%",
          transform: `scale(${pressScale.toFixed(3)})`,
          filter: "drop-shadow(0 18px 26px rgba(0,0,0,0.45))",
        }}
      >
        <svg viewBox="0 0 28 28" width={size} height={size} fill="none" aria-hidden="true">
          <path
            d="M5.9 3.9L23 12.6L14.6 15.1L11.7 23.4L5.9 3.9Z"
            fill="#ffffff"
            stroke="#0f172a"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </AbsoluteFill>
  );
};
