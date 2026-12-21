import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { EASE, at, mix } from "../cinetic/motion";
import { FONTS } from "../theme";

export const AMBER = "#f59e0b";
export const AMBER_SOFT = "#fbbf24";
export const AMBER_GLOW = "rgba(245, 158, 11, 0.36)";
export const BG_DEEP = "#07080d";
export const SURFACE = "rgba(15, 17, 24, 0.86)";
export const RIM = "rgba(255, 255, 255, 0.14)";
export const MULTI_FONT = `${FONTS.display}, "Yu Gothic UI", "Meiryo", "Noto Sans Devanagari", sans-serif`;

/** Subtle diagonal warm light sweep across glass cards & windows */
export const LightSweep: React.FC<{ start: number; dur?: number; opacity?: number }> = ({
  start,
  dur = 52,
  opacity = 0.22,
}) => {
  const frame = useCurrentFrame();
  if (frame < start || frame > start + dur) return null;
  const p = at(frame, start, dur, EASE.smoothInOut);
  const x = mix(p, -42, 132);
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        overflow: "hidden",
        borderRadius: "inherit",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: "-25%",
          bottom: "-25%",
          left: `${x}%`,
          width: "26%",
          transform: "skewX(-22deg)",
          background: `linear-gradient(90deg, transparent 0%, rgba(251,191,36,${opacity}) 50%, transparent 100%)`,
          filter: "blur(10px)",
        }}
      />
    </div>
  );
};

/** Glass surface with soft warm rim lighting on edges */
export const RimCard: React.FC<{
  children: React.ReactNode;
  active?: boolean;
  style?: React.CSSProperties;
}> = ({ children, active = false, style }) => (
  <div
    style={{
      position: "relative",
      background: SURFACE,
      border: active ? `1.5px solid rgba(251,191,36,0.58)` : `1px solid ${RIM}`,
      boxShadow: active
        ? "0 36px 90px rgba(0,0,0,0.68), 0 0 42px rgba(245,158,11,0.16), inset 0 1px 0 rgba(255,255,255,0.18)"
        : "0 36px 90px rgba(0,0,0,0.62), inset 0 1px 0 rgba(255,255,255,0.14)",
      backdropFilter: "blur(24px)",
      ...style,
    }}
  >
    {children}
  </div>
);

/** Crisp subtle warm-amber pulse orb (voice-driven harmonic waves, dark UI friendly) */
export const AmberPulseOrb: React.FC<{
  size: number;
  energy?: number;
  hueShift?: string;
  style?: React.CSSProperties;
}> = ({ size, energy = 0.6, hueShift = AMBER, style }) => {
  const frame = useCurrentFrame();
  const t = frame / 60;
  const r1 = 1 + Math.sin(t * 7.5) * 0.06 * energy;
  const r2 = 1 + Math.cos(t * 5.2 + 0.8) * 0.09 * energy;

  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        ...style,
      }}
    >
      {/* Ambient outer rim glow */}
      <div
        style={{
          position: "absolute",
          inset: "-24%",
          borderRadius: "9999px",
          background: `radial-gradient(circle, ${hueShift}55 0%, ${hueShift}18 44%, transparent 72%)`,
          filter: "blur(28px)",
          transform: `scale(${r2.toFixed(3)})`,
        }}
      />
      {/* Harmonic ring waves */}
      {[0, 1, 2].map((i) => {
        const ph = (t * 2.1 + i * 0.33) % 1;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              inset: `${mix(ph, 12, -16)}%`,
              borderRadius: "9999px",
              border: `1.5px solid ${hueShift}`,
              opacity: mix(ph, 0.55 * Math.min(1, energy + 0.35), 0),
            }}
          />
        );
      })}
      {/* Liquid core sphere */}
      <div
        style={{
          width: "68%",
          height: "68%",
          borderRadius: "9999px",
          background: `radial-gradient(circle at 34% 30%, #fef3c7 0%, ${hueShift} 46%, #78350f 96%)`,
          boxShadow: `0 0 38px ${hueShift}66, inset 0 2px 12px rgba(255,255,255,0.65)`,
          transform: `scale(${r1.toFixed(3)})`,
        }}
      />
    </div>
  );
};

/** Small bottom-centered cinematic subtitle label */
export const FilmCaption: React.FC<{
  text: string;
  opacity?: number;
  y?: number;
}> = ({ text, opacity = 1, y = 0 }) => (
  <AbsoluteFill
    style={{
      pointerEvents: "none",
      alignItems: "center",
      justifyContent: "flex-end",
      paddingBottom: 56,
    }}
  >
    <div
      style={{
        fontFamily: FONTS.display,
        fontSize: 30,
        fontWeight: 500,
        letterSpacing: "-0.02em",
        color: "rgba(255,255,255,0.9)",
        textShadow: "0 6px 28px rgba(0,0,0,0.85)",
        opacity,
        transform: `translateY(${y.toFixed(1)}px)`,
      }}
    >
      {text}
    </div>
  </AbsoluteFill>
);
