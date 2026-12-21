import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

export type LaunchBackdropVariant =
  | "chaos-dark"
  | "cream-aura"
  | "sunset-horizon"
  | "indigo-dusk"
  | "obsidian-arc";

export interface LaunchBackdropProps {
  variant: LaunchBackdropVariant;
  intensity?: number;
}

/**
 * Signature multi-act backdrops modeled after high-craft SaaS pre-launch films:
 * dark chaos -> bright cream aura reveal -> amber/indigo sunset horizon -> royal indigo dusk -> horizon arc end card.
 */
export const LaunchBackdrop: React.FC<LaunchBackdropProps> = ({
  variant,
  intensity = 1,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const driftX = Math.sin(t * 0.55) * 42;
  const driftY = Math.cos(t * 0.42) * 20;
  const breath = 0.5 + 0.5 * Math.sin(t * 1.15);

  if (variant === "cream-aura") {
    return (
      <AbsoluteFill
        style={{
          background: "linear-gradient(155deg, #fbfaf8 0%, #f1f4fb 52%, #f8f1f4 100%)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: "18%",
            top: "-18%",
            width: 980,
            height: 760,
            borderRadius: "9999px",
            background:
              "radial-gradient(circle, rgba(96, 224, 240, 0.34) 0%, rgba(168, 139, 250, 0.16) 46%, rgba(255,255,255,0) 72%)",
            filter: "blur(68px)",
            transform: `translate3d(${driftX}px, ${driftY}px, 0) scale(${1 + breath * 0.04})`,
          }}
        />
        <div
          style={{
            position: "absolute",
            right: "-6%",
            bottom: "-20%",
            width: 900,
            height: 720,
            borderRadius: "9999px",
            background:
              "radial-gradient(circle, rgba(251, 146, 60, 0.24) 0%, rgba(244, 114, 182, 0.18) 45%, rgba(255,255,255,0) 72%)",
            filter: "blur(72px)",
            transform: `translate3d(${-driftX * 0.7}px, ${-driftY}px, 0)`,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "radial-gradient(rgba(15, 23, 42, 0.06) 1px, transparent 1px)",
            backgroundSize: "34px 34px",
            opacity: 0.45,
          }}
        />
      </AbsoluteFill>
    );
  }

  if (variant === "sunset-horizon") {
    const a = 0.85 * intensity;
    return (
      <AbsoluteFill
        style={{
          background: "linear-gradient(180deg, #070a14 0%, #0d1324 52%, #131c36 100%)",
          overflow: "hidden",
        }}
      >
        {/* Cool upper royal-blue ambient lift */}
        <div
          style={{
            position: "absolute",
            left: "20%",
            top: "-22%",
            width: 1200,
            height: 620,
            borderRadius: "9999px",
            background: `radial-gradient(circle, rgba(59, 130, 246, ${(0.22 * a).toFixed(3)}) 0%, rgba(124, 58, 237, ${(0.1 * a).toFixed(3)}) 45%, rgba(7,10,20,0) 72%)`,
            filter: "blur(64px)",
            transform: `translate3d(${driftX * 0.5}px, 0, 0)`,
          }}
        />
        {/* Signature warm amber / coral sunset horizon bloom */}
        <div
          style={{
            position: "absolute",
            left: "-12%",
            right: "-12%",
            bottom: "-10%",
            height: `${52 + breath * 4}%`,
            background: `radial-gradient(66% 90% at 50% 96%, rgba(251, 146, 60, ${(0.58 * a).toFixed(3)}) 0%, rgba(244, 63, 94, ${(0.34 * a).toFixed(3)}) 34%, rgba(59, 130, 246, ${(0.24 * a).toFixed(3)}) 66%, rgba(7, 10, 20, 0) 100%)`,
            filter: "blur(38px)",
            transform: `translate3d(${-driftX * 0.4}px, 0, 0)`,
          }}
        />
        {/* Horizon golden rim */}
        <div
          style={{
            position: "absolute",
            left: "6%",
            right: "6%",
            bottom: "-6%",
            height: "18%",
            background: `radial-gradient(55% 88% at 50% 100%, rgba(254, 215, 170, ${(0.42 * a).toFixed(3)}) 0%, rgba(251, 146, 60, ${(0.26 * a).toFixed(3)}) 48%, rgba(7,10,20,0) 100%)`,
            filter: "blur(24px)",
          }}
        />
        {/* Subtle studio grid fading upward */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
            maskImage: "linear-gradient(180deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.06) 78%)",
          }}
        />
      </AbsoluteFill>
    );
  }

  if (variant === "indigo-dusk") {
    return (
      <AbsoluteFill
        style={{
          background: "linear-gradient(180deg, #0b0d1f 0%, #171a3a 58%, #2e2c6b 100%)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: "-10%",
            right: "-10%",
            bottom: "-12%",
            height: "58%",
            background:
              "radial-gradient(60% 90% at 50% 100%, rgba(167, 139, 250, 0.56) 0%, rgba(99, 102, 241, 0.34) 42%, rgba(23, 26, 58, 0) 76%)",
            filter: "blur(42px)",
            transform: `translate3d(${driftX * 0.45}px, 0, 0)`,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: "24%",
            top: "-18%",
            width: 960,
            height: 600,
            borderRadius: "9999px",
            background:
              "radial-gradient(circle, rgba(56, 189, 248, 0.22) 0%, rgba(11,13,31,0) 70%)",
            filter: "blur(60px)",
          }}
        />
      </AbsoluteFill>
    );
  }

  if (variant === "obsidian-arc") {
    const glowEntry = interpolate(frame, [0, 20], [0.4, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    return (
      <AbsoluteFill
        style={{
          background: "linear-gradient(180deg, #05060b 0%, #090b14 64%, #0f1020 100%)",
          overflow: "hidden",
        }}
      >
        {/* Dramatic curved horizon wings echoing the final frame of the reference */}
        <svg
          width="1920"
          height="1080"
          viewBox="0 0 1920 1080"
          style={{ position: "absolute", inset: 0, opacity: glowEntry }}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="vaani-arc-wing" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="rgba(59,130,246,0)" />
              <stop offset="28%" stopColor="rgba(96,165,250,0.42)" />
              <stop offset="50%" stopColor="rgba(251,191,36,0.92)" />
              <stop offset="72%" stopColor="rgba(244,114,182,0.48)" />
              <stop offset="100%" stopColor="rgba(167,139,250,0)" />
            </linearGradient>
            <radialGradient id="vaani-arc-glow" cx="50%" cy="62%" r="48%">
              <stop offset="0%" stopColor="rgba(251,146,60,0.42)" />
              <stop offset="42%" stopColor="rgba(139,92,246,0.28)" />
              <stop offset="100%" stopColor="rgba(5,6,11,0)" />
            </radialGradient>
          </defs>
          <ellipse cx="960" cy="640" rx="820" ry="320" fill="url(#vaani-arc-glow)" />
          <path
            d="M -60 720 Q 960 280 1980 720"
            fill="none"
            stroke="url(#vaani-arc-wing)"
            strokeWidth="3.5"
          />
          <path
            d="M 120 790 Q 960 390 1800 790"
            fill="none"
            stroke="url(#vaani-arc-wing)"
            strokeWidth="1.6"
            opacity="0.45"
          />
        </svg>
      </AbsoluteFill>
    );
  }

  // chaos-dark
  return (
    <AbsoluteFill
      style={{
        background: "radial-gradient(80% 70% at 50% 48%, #161829 0%, #090a12 72%, #05060b 100%)",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: "26%",
          top: "18%",
          width: 920,
          height: 520,
          borderRadius: "9999px",
          background:
            "radial-gradient(circle, rgba(244, 63, 94, 0.22) 0%, rgba(99, 102, 241, 0.16) 52%, rgba(5,6,11,0) 78%)",
          filter: "blur(64px)",
          transform: `translate3d(${driftX * 0.4}px, ${driftY * 0.5}px, 0)`,
        }}
      />
    </AbsoluteFill>
  );
};
