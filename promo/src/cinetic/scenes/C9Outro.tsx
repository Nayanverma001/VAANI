import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, at, mix, springAt } from "../motion";
import { CinemaSceneShell } from "../CinemaStage";
import { HeroOrb3D } from "../HeroOrb3D";
import { VaaniMark } from "../../components/VaaniOrb";
import { FONTS } from "../../theme";

export const C9Outro: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const orbIn = springAt(frame, fps, 0);
  const logoIn = springAt(frame, fps, 10);
  const ctaIn = springAt(frame, fps, 24);
  const fadeOut = 1 - at(frame, duration - 16, 16, EASE.smoothInOut);

  return (
    <CinemaSceneShell duration={duration} enter="inverse-zoom" exit="none">
      <AbsoluteFill
        style={{
          background: "linear-gradient(170deg, #050a1a 0%, #0b193f 56%, #132559 100%)",
          overflow: "hidden",
          opacity: fadeOut,
        }}
      >
        {/* Dramatic sweeping luminous horizon wings matching reference ending */}
        <svg
          width="1920"
          height="1080"
          viewBox="0 0 1920 1080"
          style={{ position: "absolute", inset: 0 }}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="c9-arc" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="rgba(56,189,248,0)" />
              <stop offset="28%" stopColor="rgba(56,189,248,0.6)" />
              <stop offset="50%" stopColor="rgba(253,230,138,1)" />
              <stop offset="72%" stopColor="rgba(244,114,182,0.65)" />
              <stop offset="100%" stopColor="rgba(167,139,250,0)" />
            </linearGradient>
            <radialGradient id="c9-bloom" cx="50%" cy="62%" r="48%">
              <stop offset="0%" stopColor="rgba(251,191,36,0.48)" />
              <stop offset="40%" stopColor="rgba(244,114,182,0.28)" />
              <stop offset="100%" stopColor="rgba(6,7,15,0)" />
            </radialGradient>
          </defs>
          <ellipse cx="960" cy="640" rx="860" ry="340" fill="url(#c9-bloom)" />
          <path d="M -60 740 Q 960 250 1980 740" fill="none" stroke="url(#c9-arc)" strokeWidth="4" />
          <path d="M 100 810 Q 960 360 1820 810" fill="none" stroke="url(#c9-arc)" strokeWidth="1.8" opacity="0.48" />
        </svg>

        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 18 }}>
          <div style={{ transform: `translateY(${mix(orbIn, 70, -6)}px) scale(${mix(orbIn, 0.72, 1)})` }}>
            <HeroOrb3D size={420} mood="climax" energy={1.42} spinOffset={3.1} />
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 26,
              opacity: logoIn,
              transform: `translateY(${mix(logoIn, 32, 0)}px)`,
            }}
          >
            <div
              style={{
                padding: 16,
                borderRadius: 28,
                background: "rgba(255,255,255,0.1)",
                border: "1.5px solid rgba(255,255,255,0.34)",
                backdropFilter: "blur(16px)",
                boxShadow: "0 18px 46px rgba(0,0,0,0.45)",
                display: "flex",
              }}
            >
              <VaaniMark size={64} framed={false} />
            </div>
            <div
              style={{
                fontFamily: FONTS.display,
                fontSize: 132,
                fontWeight: 700,
                letterSpacing: "-0.05em",
                color: "#ffffff",
                textShadow: "0 20px 70px rgba(0,0,0,0.7)",
                lineHeight: 1,
              }}
            >
              Vaani
            </div>
          </div>

          <div style={{ fontFamily: FONTS.display, fontSize: 32, color: "rgba(255,255,255,0.8)", fontWeight: 500, opacity: logoIn }}>
            Speak once. Write everywhere.
          </div>

          <div
            style={{
              marginTop: 14,
              display: "inline-flex",
              alignItems: "center",
              gap: 14,
              padding: "18px 42px",
              borderRadius: 999,
              background: "linear-gradient(120deg, rgba(255,255,255,0.18), rgba(251,191,36,0.28))",
              border: "1.5px solid rgba(255,255,255,0.55)",
              backdropFilter: "blur(18px)",
              boxShadow: "0 24px 64px rgba(0,0,0,0.55), 0 0 46px rgba(251,191,36,0.3)",
              opacity: ctaIn,
              transform: `scale(${mix(ctaIn, 0.88, 1)})`,
            }}
          >
            <Img src={staticFile("logos/github.dark.svg")} style={{ width: 28, height: 28 }} />
            <span style={{ fontFamily: FONTS.display, fontSize: 26, fontWeight: 700, color: "#fff" }}>
              Launching Soon • github.com/Nayanverma001/VAANI
            </span>
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    </CinemaSceneShell>
  );
};
