import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, at, mix, springAt } from "../../cinetic/motion";
import { CinemaSceneShell } from "../../cinetic/CinemaStage";
import { HeroOrb3D } from "../../cinetic/HeroOrb3D";
import { VaaniMark } from "../../components/VaaniOrb";
import { FONTS } from "../../theme";

export const O9Outro: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const orbIn = springAt(frame, fps, 0);
  const logoIn = springAt(frame, fps, 8);
  const ctaIn = springAt(frame, fps, 18);
  const fadeOut = 1 - at(frame, duration - 14, 14, EASE.smoothInOut);

  return (
    <CinemaSceneShell duration={duration} enter="inverse-zoom" exit="none">
      <AbsoluteFill
        style={{
          background: "linear-gradient(180deg, #06070f 0%, #0b0d1b 58%, #161430 100%)",
          overflow: "hidden",
          opacity: fadeOut,
        }}
      >
        <svg width="1920" height="1080" viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }} aria-hidden="true">
          <defs>
            <linearGradient id="o9-arc" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="rgba(56,189,248,0)" />
              <stop offset="28%" stopColor="rgba(56,189,248,0.68)" />
              <stop offset="50%" stopColor="rgba(253,230,138,1)" />
              <stop offset="72%" stopColor="rgba(244,114,182,0.68)" />
              <stop offset="100%" stopColor="rgba(167,139,250,0)" />
            </linearGradient>
            <radialGradient id="o9-bloom" cx="50%" cy="62%" r="48%">
              <stop offset="0%" stopColor="rgba(251,191,36,0.46)" />
              <stop offset="40%" stopColor="rgba(244,114,182,0.28)" />
              <stop offset="100%" stopColor="rgba(6,7,15,0)" />
            </radialGradient>
          </defs>
          <ellipse cx="960" cy="640" rx="860" ry="340" fill="url(#o9-bloom)" />
          <path d="M -60 740 Q 960 250 1980 740" fill="none" stroke="url(#o9-arc)" strokeWidth="4" />
        </svg>

        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 18 }}>
          <div style={{ transform: `translateY(${mix(orbIn, 60, -6)}px) scale(${mix(orbIn, 0.74, 1)})` }}>
            <HeroOrb3D size={410} mood="climax" energy={1.45} spinOffset={3.1} />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 24, opacity: logoIn, transform: `translateY(${mix(logoIn, 28, 0)}px)` }}>
            <div style={{ padding: 14, borderRadius: 26, background: "rgba(255,255,255,0.1)", border: "1.5px solid rgba(255,255,255,0.34)", backdropFilter: "blur(16px)", display: "flex" }}>
              <VaaniMark size={60} framed={false} />
            </div>
            <div style={{ fontFamily: FONTS.display, fontSize: 130, fontWeight: 800, letterSpacing: "-0.05em", color: "#fff", lineHeight: 1 }}>
              Vaani
            </div>
          </div>

          <div style={{ fontFamily: FONTS.display, fontSize: 32, color: "rgba(255,255,255,0.82)", fontWeight: 500, opacity: logoIn }}>
            Speak once. Write everywhere.
          </div>

          <div
            style={{
              marginTop: 12,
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
              Launching Now • github.com/Nayanverma001/VAANI
            </span>
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    </CinemaSceneShell>
  );
};
