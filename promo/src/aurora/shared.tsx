import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { EASE, at, mix } from "../cinetic/motion";
import { FONTS } from "../theme";

export const MULTI_FONT = `${FONTS.display}, "Yu Gothic UI", "Meiryo", "Noto Sans Devanagari", sans-serif`;
export const GRAD_TEXT: React.CSSProperties = {
  background: "linear-gradient(100deg, #f472b6 0%, #c084fc 48%, #22d3ee 100%)",
  WebkitBackgroundClip: "text",
  WebkitTextFillColor: "transparent",
};

/** Deep navy to cobalt background with a slowly flowing amber/orange aurora wave rising from bottom */
export const AuroraBackdrop: React.FC<{
  waveRise?: number;
  hue?: "amber" | "violet" | "teal";
  light?: boolean;
}> = ({ waveRise = 1, hue = "amber", light = false }) => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  const shift = Math.sin(t * 0.65) * 48;

  const waveColor =
    hue === "violet"
      ? "rgba(167,139,250,0.48), rgba(244,114,182,0.34), rgba(34,211,238,0.18)"
      : hue === "teal"
        ? "rgba(34,211,238,0.46), rgba(56,189,248,0.3), rgba(251,146,60,0.2)"
        : "rgba(251,146,60,0.58), rgba(245,158,11,0.42), rgba(244,114,182,0.2)";

  if (light) {
    return (
      <AbsoluteFill
        style={{
          background: "linear-gradient(150deg, #f8f7f3 0%, #f1f5f9 55%, #fff7ed 100%)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: "20%",
            top: "-18%",
            width: 1100,
            height: 760,
            borderRadius: "9999px",
            background: "radial-gradient(circle, rgba(244,114,182,0.18) 0%, rgba(34,211,238,0.16) 45%, transparent 72%)",
            filter: "blur(72px)",
          }}
        />
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill
      style={{
        background: "linear-gradient(170deg, #050a1a 0%, #0b193f 56%, #132559 100%)",
        overflow: "hidden",
      }}
    >
      {/* Slowly flowing bottom aurora wave */}
      <div
        style={{
          position: "absolute",
          left: "-15%",
          right: "-15%",
          bottom: mix(waveRise, -460, -190),
          height: 540,
          borderRadius: "50% 50% 0 0",
          background: `radial-gradient(ellipse at 50% 60%, ${waveColor}, transparent 74%)`,
          filter: "blur(54px)",
          transform: `translate3d(${shift.toFixed(1)}px, 0, 0) scaleY(${(1 + Math.sin(t * 0.9) * 0.08).toFixed(3)})`,
          opacity: waveRise,
        }}
      />
      {/* Subtle cobalt top sheen */}
      <div
        style={{
          position: "absolute",
          left: "10%",
          top: "-22%",
          width: 1200,
          height: 520,
          borderRadius: "9999px",
          background: "radial-gradient(circle, rgba(56,189,248,0.14) 0%, transparent 72%)",
          filter: "blur(68px)",
        }}
      />
    </AbsoluteFill>
  );
};

/** Signature Vaani pink-cyan glowing orb with thin teal ring, breathing & voice-reactive */
export const PinkCyanOrb: React.FC<{
  size: number;
  energy?: number;
  stretchX?: number;
  style?: React.CSSProperties;
}> = ({ size, energy = 0.25, stretchX = 1, style }) => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  const breath = 1 + Math.sin(t * 2.4) * 0.045 + Math.sin(t * 8.5) * 0.06 * energy;

  return (
    <div
      style={{
        position: "relative",
        width: size * stretchX,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        ...style,
      }}
    >
      {/* Ambient pink-cyan halo */}
      <div
        style={{
          position: "absolute",
          inset: "-28%",
          borderRadius: "9999px",
          background: "radial-gradient(circle, rgba(244,114,182,0.48) 0%, rgba(34,211,238,0.34) 44%, transparent 72%)",
          filter: "blur(30px)",
          transform: `scale(${breath.toFixed(3)})`,
        }}
      />
      {/* Thin teal orbital ring */}
      <div
        style={{
          position: "absolute",
          inset: "-6%",
          borderRadius: "9999px",
          border: "1.8px solid rgba(45,212,191,0.72)",
          boxShadow: "0 0 22px rgba(45,212,191,0.45)",
          transform: `scale(${(breath * 1.03).toFixed(3)}) rotate(${(t * 14).toFixed(1)}deg)`,
        }}
      />
      {/* Soft pink-cyan liquid core */}
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: "9999px",
          background: "radial-gradient(circle at 30% 28%, #ffffff 0%, #f9a8d4 28%, #c084fc 54%, #22d3ee 88%)",
          boxShadow: "0 0 42px rgba(244,114,182,0.5), inset 0 4px 18px rgba(255,255,255,0.78)",
          transform: `scale(${breath.toFixed(3)})`,
        }}
      />
    </div>
  );
};

/** Word-by-word blur-in text (400-600ms ease-out), ONE gradient word allowed */
export const WordBlurLine: React.FC<{
  words: string[];
  gradientWord?: string;
  startFrame?: number;
  size?: number;
  color?: string;
  stagger?: number;
}> = ({ words, gradientWord, startFrame = 0, size = 86, color = "#ffffff", stagger = 4 }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: `0 ${Math.round(size * 0.24)}px` }}>
      {words.map((w, i) => {
        const p = at(frame, startFrame + i * stagger, 16, EASE.expoOut);
        const blur = mix(p, 12, 0);
        const isGrad = gradientWord && w === gradientWord;
        return (
          <span
            key={`${w}-${i}`}
            style={{
              fontFamily: MULTI_FONT,
              fontSize: size,
              fontWeight: 700,
              letterSpacing: "-0.04em",
              lineHeight: 1.08,
              color: isGrad ? undefined : color,
              ...(isGrad ? GRAD_TEXT : undefined),
              opacity: p,
              filter: blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : undefined,
              transform: `translateY(${mix(p, 22, 0)}px)`,
            }}
          >
            {w}
          </span>
        );
      })}
    </div>
  );
};

/** Frosted-glass UI card with soft rim light */
export const GlassCard: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ children, style }) => (
  <div
    style={{
      position: "relative",
      background: "rgba(10, 18, 42, 0.72)",
      border: "1px solid rgba(255,255,255,0.18)",
      boxShadow: "0 36px 90px rgba(0,0,0,0.52), inset 0 1px 0 rgba(255,255,255,0.22)",
      backdropFilter: "blur(22px)",
      borderRadius: 28,
      ...style,
    }}
  >
    {children}
  </div>
);

/** Smooth hand-pointer cursor that moves & clicks real UI */
export const HandPointer: React.FC<{ x: number; y: number; clicking?: boolean; opacity?: number }> = ({
  x,
  y,
  clicking = false,
  opacity = 1,
}) => (
  <div
    style={{
      position: "absolute",
      left: x - 14,
      top: y - 10,
      opacity,
      pointerEvents: "none",
      zIndex: 60,
      transform: `scale(${clicking ? 0.84 : 1})`,
      filter: "drop-shadow(0 12px 22px rgba(0,0,0,0.45))",
    }}
  >
    <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
      <path d="M5.5 3.2L19 10.6L12.3 12.6L9.8 19.2L5.5 3.2Z" fill="#fff" stroke="#0f172a" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  </div>
);
