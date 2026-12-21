import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { LayoutMode, StageFrame } from "../components/StageFrame";
import { VaaniMark } from "../components/VaaniOrb";
import { COLORS, EASINGS, FONTS, SPRINGS } from "../theme";

export type Scene8EndCardProps = {
  layout: LayoutMode;
};

/**
 * Scene 8 (26.2s - 28.5s · 69 frames): Clean Obsidian End Card featuring
 * the deterministic Vaani Shiro-Wave emblem, Instrument Sans wordmark, tagline, and GitHub CTA.
 */
export const Scene8EndCard: React.FC<Scene8EndCardProps> = ({ layout }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isWide = layout === "wide";

  const logoSpring = spring({
    frame,
    fps,
    config: SPRINGS.smooth,
  });

  const textOpacity = interpolate(frame, [10, 24], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.unslop,
  });

  const badgeOpacity = interpolate(frame, [20, 34], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.smoothOut,
  });

  return (
    <StageFrame layout={layout} durationInFrames={69}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
        }}
      >
        {/* Framed Shiro-Wave vector emblem */}
        <div
          style={{
            marginBottom: 32,
            opacity: logoSpring,
            transform: `scale(${interpolate(logoSpring, [0, 1], [0.88, 1]).toFixed(4)})`,
            filter: "drop-shadow(0 18px 46px rgba(225, 29, 72, 0.28))",
          }}
        >
          <VaaniMark size={isWide ? 116 : 112} framed />
        </div>

        {/* Crisp Instrument Sans wordmark (zero unlicensed Eleven Twenty fonts) */}
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: isWide ? 104 : 96,
            fontWeight: 600,
            letterSpacing: "-0.04em",
            lineHeight: 1,
            color: COLORS.textPrimary,
            opacity: logoSpring,
            transform: `translate3d(0, ${interpolate(logoSpring, [0, 1], [14, 0]).toFixed(1)}px, 0)`,
          }}
        >
          Vaani
        </div>

        <div
          style={{
            marginTop: 14,
            fontFamily: FONTS.display,
            fontSize: 20,
            fontWeight: 600,
            letterSpacing: "0.22em",
            textTransform: "uppercase",
            color: COLORS.amberWarm,
            opacity: textOpacity,
          }}
        >
          Voice Studio · 20 Languages
        </div>

        <div
          style={{
            marginTop: 32,
            fontFamily: FONTS.display,
            fontSize: isWide ? 42 : 44,
            fontWeight: 500,
            letterSpacing: "-0.02em",
            lineHeight: 1.25,
            color: COLORS.textSecondary,
            maxWidth: 680,
            opacity: textOpacity,
            transform: `translate3d(0, ${interpolate(textOpacity, [0, 1], [10, 0]).toFixed(1)}px, 0)`,
          }}
        >
          Speak any language. Type any language.
        </div>

        {/* Open-source repo + Windows callout */}
        <div
          style={{
            marginTop: 46,
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: 14,
            opacity: badgeOpacity,
            transform: `translate3d(0, ${interpolate(badgeOpacity, [0, 1], [8, 0]).toFixed(1)}px, 0)`,
          }}
        >
          <span
            style={{
              padding: "12px 24px",
              borderRadius: 999,
              backgroundColor: "rgba(225, 29, 72, 0.16)",
              border: `1px solid ${COLORS.borderAccent}`,
              fontFamily: FONTS.display,
              fontSize: 22,
              fontWeight: 600,
              color: COLORS.textPrimary,
            }}
          >
            github.com/Nayanverma001/VAANI
          </span>
          <span
            style={{
              padding: "12px 22px",
              borderRadius: 999,
              backgroundColor: COLORS.surfacePill,
              border: `1px solid ${COLORS.borderSubtle}`,
              fontFamily: FONTS.display,
              fontSize: 22,
              fontWeight: 500,
              color: COLORS.textSecondary,
            }}
          >
            Free &amp; Open Source · Windows
          </span>
        </div>
      </div>
    </StageFrame>
  );
};
