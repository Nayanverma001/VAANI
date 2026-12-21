import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, EASINGS, FONTS, SPRINGS } from "../theme";

export type FloatingPillProps = {
  enterFrame?: number;
  listening?: boolean;
  /** Elapsed timer base offset in frames (used cleanly to display 0:01..0:05). */
  speechStartFrame?: number;
  languageLabel?: string;
  toneLabel?: string;
  scale?: number;
};

const BAR_COUNT = 14;

/**
 * Deterministic vector recreation of Vaani's Wispr-Flow floating bottom capsule (`PillApp`),
 * adapted to the promo's Obsidian Crimson-Amber visual tokens.
 */
export const FloatingPill: React.FC<FloatingPillProps> = ({
  enterFrame = 0,
  listening = true,
  speechStartFrame = 10,
  languageLabel = "Hinglish",
  toneLabel = "Casual",
  scale = 1,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const appear = spring({
    frame: Math.max(0, frame - enterFrame),
    fps,
    config: SPRINGS.bouncy,
  });

  const opacity = interpolate(frame, [enterFrame, enterFrame + 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.smoothOut,
  });

  const riseY = interpolate(appear, [0, 1], [18, 0]);
  const s = interpolate(appear, [0, 1], [0.94, 1]) * scale;

  const speechElapsed = Math.max(0, Math.floor((frame - speechStartFrame) / fps));
  const timerText = `0:${String(Math.min(59, speechElapsed)).padStart(2, "0")}`;

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 18,
        padding: "14px 22px",
        borderRadius: 999,
        background:
          "linear-gradient(180deg, rgba(28, 22, 22, 0.94) 0%, rgba(15, 12, 12, 0.96) 100%)",
        border: `1px solid ${listening ? "rgba(225, 29, 72, 0.48)" : COLORS.borderSubtle}`,
        boxShadow: listening
          ? "0 20px 54px rgba(0, 0, 0, 0.72), 0 0 32px rgba(225, 29, 72, 0.22)"
          : "0 18px 46px rgba(0, 0, 0, 0.6)",
        backdropFilter: "blur(18px)",
        opacity,
        transform: `translate3d(0, ${riseY.toFixed(1)}px, 0) scale(${s.toFixed(4)})`,
      }}
    >
      {/* Mic pulse button */}
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: 999,
          background: listening
            ? "radial-gradient(circle, rgba(225, 29, 72, 0.34) 0%, rgba(225, 29, 72, 0.14) 100%)"
            : "rgba(245, 241, 234, 0.08)",
          border: `1px solid ${listening ? "rgba(225, 29, 72, 0.65)" : COLORS.borderSubtle}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect
            x="9"
            y="3"
            width="6"
            height="11"
            rx="3"
            stroke={listening ? COLORS.amberWarm : COLORS.textPrimary}
            strokeWidth="2"
          />
          <path
            d="M5 11a7 7 0 0 0 14 0M12 18v3"
            stroke={listening ? COLORS.amberWarm : COLORS.textPrimary}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Deterministic 14-bar acoustic spectrum */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 4.5,
          height: 36,
        }}
      >
        {Array.from({ length: BAR_COUNT }, (_, i) => {
          const centerWeight = 1 - Math.abs(i - (BAR_COUNT - 1) / 2) / ((BAR_COUNT - 1) / 2);
          const envelope = 0.35 + centerWeight * 0.65;
          const wave =
            0.5 +
            0.5 *
              Math.sin(frame * 0.36 + i * 0.78) *
              Math.cos(frame * 0.19 - i * 0.42);
          const heightPx = listening
            ? Math.round(6 + envelope * (6 + wave * 24))
            : Math.round(6 + centerWeight * 5);

          const isHot = i >= 4 && i <= 9 && listening;

          return (
            <div
              key={i}
              style={{
                width: 4,
                height: heightPx,
                borderRadius: 999,
                background: isHot ? COLORS.amberWarm : COLORS.crimson,
                opacity: listening ? 0.92 : 0.4,
              }}
            />
          );
        })}
      </div>

      {/* Timer */}
      <span
        style={{
          fontFamily: FONTS.display,
          fontSize: 21,
          fontWeight: 500,
          fontVariantNumeric: "tabular-nums",
          color: COLORS.textSecondary,
          minWidth: 44,
        }}
      >
        {timerText}
      </span>

      {/* Language & Tone chips matching real PillApp layout */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
        }}
      >
        <span
          style={{
            padding: "6px 14px",
            borderRadius: 10,
            backgroundColor: "rgba(245, 241, 234, 0.08)",
            border: `1px solid ${COLORS.borderSubtle}`,
            fontFamily: FONTS.display,
            fontSize: 18,
            fontWeight: 600,
            color: COLORS.textPrimary,
          }}
        >
          {languageLabel}
        </span>
        <span
          style={{
            padding: "6px 14px",
            borderRadius: 10,
            backgroundColor: "rgba(225, 29, 72, 0.16)",
            border: `1px solid ${COLORS.borderAccent}`,
            fontFamily: FONTS.display,
            fontSize: 18,
            fontWeight: 500,
            color: COLORS.amberWarm,
          }}
        >
          {toneLabel}
        </span>
      </div>
    </div>
  );
};
