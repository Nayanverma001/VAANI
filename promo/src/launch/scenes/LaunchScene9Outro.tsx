import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FONTS, SPRINGS } from "../../theme";
import { VaaniMark } from "../../components/VaaniOrb";
import { IridescentOrb } from "../IridescentOrb";
import { LaunchBackdrop } from "../LaunchBackdrop";

export const LaunchScene9Outro: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const orbIn = spring({ frame: Math.max(0, frame - 2), fps, config: SPRINGS.smooth });
  const logoIn = spring({ frame: Math.max(0, frame - 14), fps, config: SPRINGS.smooth });
  const ctaIn = spring({ frame: Math.max(0, frame - 32), fps, config: SPRINGS.bouncy });

  const fadeOut = interpolate(frame, [duration - 18, duration], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ overflow: "hidden", opacity: fadeOut }}>
      <LaunchBackdrop variant="obsidian-arc" />

      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 24 }}>
        {/* Rising luminous hero orb sitting above horizon wing arc */}
        <div
          style={{
            transform: `translateY(${interpolate(orbIn, [0, 1], [60, -8])}px)`,
          }}
        >
          <IridescentOrb size={236} enterFrame={2} energy={1.4}>
            <div
              style={{
                padding: 18,
                borderRadius: 28,
                background: "rgba(9, 11, 20, 0.72)",
                backdropFilter: "blur(8px)",
                display: "flex",
              }}
            >
              <VaaniMark size={70} framed={false} />
            </div>
          </IridescentOrb>
        </div>

        {/* Crisp Brand Wordmark */}
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 122,
            fontWeight: 700,
            letterSpacing: "-0.045em",
            color: "#ffffff",
            opacity: logoIn,
            transform: `translateY(${interpolate(logoIn, [0, 1], [24, 0])}px)`,
            textShadow: "0 20px 60px rgba(0,0,0,0.7)",
          }}
        >
          Vaani
        </div>

        {/* Tagline */}
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 30,
            color: "rgba(248,250,252,0.76)",
            fontWeight: 500,
            marginTop: -10,
            opacity: logoIn,
          }}
        >
          Speak once. Write everywhere.
        </div>

        {/* Frosted Pre-Launch CTA Pill */}
        <div
          style={{
            marginTop: 18,
            padding: "18px 42px",
            borderRadius: 999,
            background: "linear-gradient(120deg, rgba(255,255,255,0.16), rgba(251,146,60,0.22))",
            border: "1.5px solid rgba(255,255,255,0.45)",
            backdropFilter: "blur(16px)",
            boxShadow: "0 20px 56px rgba(0,0,0,0.6), 0 0 42px rgba(251,146,60,0.26)",
            fontFamily: FONTS.display,
            fontSize: 26,
            fontWeight: 600,
            color: "#ffffff",
            opacity: Math.min(1, ctaIn),
            transform: `scale(${interpolate(ctaIn, [0, 1], [0.9, 1])})`,
          }}
        >
          Launching Soon • github.com/Nayanverma001/flow
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
