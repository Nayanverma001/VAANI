import React, { useId } from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, EASINGS, SPRINGS } from "../theme";

export interface VaaniMarkProps {
  /** Pixel square dimension of the Vaani Shiro-Wave emblem. */
  size?: number;
  /** Whether to draw the dark obsidian tile frame around the strokes. */
  framed?: boolean;
}

/**
 * Deterministic Shiro-Wave vector mark adapted directly from
 * `apps/desktop/src/renderer/src/components/VaaniLogo.tsx`.
 */
export const VaaniMark: React.FC<VaaniMarkProps> = ({ size = 56, framed = false }) => {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-label="Vaani mark">
      {framed && (
        <>
          <rect width="64" height="64" rx="16" fill="rgba(22, 19, 18, 0.85)" />
          <rect
            x="0.75"
            y="0.75"
            width="62.5"
            height="62.5"
            rx="15.25"
            stroke={COLORS.borderSubtle}
            strokeWidth="1.5"
          />
        </>
      )}
      <path
        d="M16 19H44.5C47 19 49 21 49 23.5V27"
        stroke={COLORS.textPrimary}
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M22 19V34C22 41.2 27.4 46 33.8 46C38.6 46 42.4 43.2 44.5 39"
        stroke={COLORS.crimson}
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path d="M31 27V37" stroke={COLORS.crimson} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M38 24.5V39.5" stroke={COLORS.textPrimary} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M49 34V45.5" stroke={COLORS.amberWarm} strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  );
};

export interface VaaniOrbProps {
  /** Base visual diameter of the orb in pixels. */
  size?: number;
  /** Frame when the orb fades/springs into frame. */
  enterFrame?: number;
  /** Emits calm outward acoustic ripple rings when listening/pulsing. */
  active?: boolean;
  /** Renders the monochrome/accent Shiro-Wave emblem inside the core. */
  showMark?: boolean;
  /** Energy multiplier [0.4..1.8] for climax pulses (e.g., Scene 7). */
  energy?: number;
}

/**
 * Deterministic crimson-amber acoustic orb rendered purely with inline transforms
 * and radial SVG/CSS gradients so every rendered frame is bit-for-bit reproducible.
 */
export const VaaniOrb: React.FC<VaaniOrbProps> = ({
  size = 184,
  enterFrame = 4,
  active = true,
  showMark = false,
  energy = 1,
}) => {
  const uid = useId();
  const coreGradId = `vaani-orb-core-${uid}`;
  const emberGradId = `vaani-orb-ember-${uid}`;
  const ringPrimaryId = `vaani-ring-primary-${uid}`;
  const ringSecondaryId = `vaani-ring-secondary-${uid}`;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const seconds = frame / fps;

  const entryProgress = spring({
    frame: Math.max(0, frame - enterFrame),
    fps,
    config: SPRINGS.smooth,
  });

  const baseOpacity = interpolate(frame, [enterFrame, enterFrame + 14], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.smoothOut,
  });

  const scale = interpolate(entryProgress, [0, 1], [0.9, 1]);
  const slowBreath = 0.5 + 0.5 * Math.sin(seconds * 2.1);
  const auraScale = 1 + (0.04 + slowBreath * 0.05) * energy;
  const ringAngleA = seconds * 22;
  const ringAngleB = -seconds * 14;

  // One calm outward ripple wave when active so motion stays subtle and restrained.
  const rippleCycle = (seconds * 0.55) % 1;
  const rippleScale = interpolate(rippleCycle, [0, 1], [1, 1.56]);
  const rippleOpacity = active
    ? interpolate(rippleCycle, [0, 0.25, 1], [0, 0.34 * energy, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 0;

  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        opacity: baseOpacity,
        transform: `scale(${scale})`,
      }}
    >
      {/* Ambient crimson-amber atmospheric halo */}
      <div
        style={{
          position: "absolute",
          inset: -size * 0.38,
          borderRadius: "9999px",
          background:
            "radial-gradient(circle, rgba(225, 29, 72, 0.34) 0%, rgba(217, 119, 6, 0.16) 46%, rgba(12, 10, 9, 0) 74%)",
          filter: "blur(24px)",
          transform: `scale(${auraScale})`,
          opacity: 0.72 + slowBreath * 0.22,
          pointerEvents: "none",
        }}
      />

      {/* Single subtle expanding acoustic wave ring */}
      {active && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "9999px",
            border: "1.5px solid rgba(245, 158, 11, 0.55)",
            transform: `scale(${rippleScale})`,
            opacity: rippleOpacity,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Dual orbital harmonic SVG arcs */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 200 200"
        style={{ position: "absolute", inset: 0, overflow: "visible" }}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={coreGradId} cx="40%" cy="34%" r="68%">
            <stop offset="0%" stopColor="rgba(42, 24, 26, 0.96)" />
            <stop offset="60%" stopColor="rgba(18, 13, 13, 0.98)" />
            <stop offset="100%" stopColor="rgba(12, 10, 9, 1)" />
          </radialGradient>
          <radialGradient id={emberGradId} cx="50%" cy="54%" r="55%">
            <stop offset="0%" stopColor={COLORS.textPrimary} stopOpacity="0.42" />
            <stop offset="32%" stopColor={COLORS.amberWarm} stopOpacity="0.34" />
            <stop offset="66%" stopColor={COLORS.crimson} stopOpacity="0.22" />
            <stop offset="100%" stopColor={COLORS.obsidian} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={ringPrimaryId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={COLORS.textPrimary} stopOpacity="0.92" />
            <stop offset="45%" stopColor={COLORS.amberWarm} stopOpacity="0.88" />
            <stop offset="100%" stopColor={COLORS.crimson} stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id={ringSecondaryId} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={COLORS.crimson} stopOpacity="0.72" />
            <stop offset="60%" stopColor={COLORS.amber} stopOpacity="0.35" />
            <stop offset="100%" stopColor={COLORS.textPrimary} stopOpacity="0.12" />
          </linearGradient>
        </defs>

        {/* Dark glass sphere body */}
        <circle
          cx="100"
          cy="100"
          r="76"
          fill={`url(#${coreGradId})`}
          stroke={COLORS.borderSubtle}
          strokeWidth="1.2"
        />

        {/* Diffused crimson-amber acoustic core shimmer */}
        <circle
          cx="100"
          cy="100"
          r={56 + slowBreath * 4}
          fill={`url(#${emberGradId})`}
          opacity={0.78 + slowBreath * 0.22}
        />
        <circle
          cx="100"
          cy="100"
          r={42 + slowBreath * 2.5}
          fill="none"
          stroke="rgba(245, 158, 11, 0.2)"
          strokeWidth="1"
        />

        {/* Rotating primary luminous orbital rim */}
        <g transform={`rotate(${ringAngleA} 100 100)`}>
          <circle
            cx="100"
            cy="100"
            r="84"
            fill="none"
            stroke={`url(#${ringPrimaryId})`}
            strokeWidth="2.2"
            strokeDasharray="240 90 120 78"
            strokeLinecap="round"
          />
        </g>

        {/* Counter-rotating finer secondary rim */}
        <g transform={`rotate(${ringAngleB} 100 100)`}>
          <circle
            cx="100"
            cy="100"
            r="94"
            fill="none"
            stroke={`url(#${ringSecondaryId})`}
            strokeWidth="1.2"
            strokeDasharray="110 70 180 90"
            strokeLinecap="round"
          />
        </g>
      </svg>

      {/* Center brand emblem */}
      {showMark && (
        <div
          style={{
            position: "relative",
            zIndex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <VaaniMark size={Math.round(size * 0.38)} framed={false} />
        </div>
      )}
    </div>
  );
};
