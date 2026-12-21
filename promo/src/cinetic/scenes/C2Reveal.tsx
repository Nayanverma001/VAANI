import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, at, logScale, mix, springAt } from "../motion";
import { CinemaSceneShell } from "../CinemaStage";
import { HeroOrb3D } from "../HeroOrb3D";
import { VaaniMark } from "../../components/VaaniOrb";
import { FONTS } from "../../theme";

export const C2Reveal: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Bright luminous airy pearl-daylight reveal mirroring Evvy's iconic 00:04 wow moment
  const camP = at(frame, 0, duration, EASE.smoothInOut);
  const camScale = logScale(0.95, 1.08, camP);
  const split = Math.round(duration * 0.44);

  const orbEnter = springAt(frame, fps, 0);
  const t1In = at(frame, 4, 14, EASE.expoOut);
  const t1Out = at(frame, split - 8, 8, EASE.expoIn);
  const t2In = at(frame, split - 2, 16, EASE.expoOut);

  return (
    <CinemaSceneShell duration={duration} enter="zoom-in" exit="whip-left">
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(145deg, #ffffff 0%, #eef2ff 45%, #fff1f2 78%, #fefce8 100%)",
          overflow: "hidden",
        }}
      >
        {/* Soft luminous pastel light blooms */}
        <div
          style={{
            position: "absolute",
            left: "8%",
            top: "-18%",
            width: 1100,
            height: 820,
            borderRadius: "9999px",
            background: "radial-gradient(circle, rgba(56,189,248,0.34) 0%, rgba(167,139,250,0.18) 45%, transparent 72%)",
            filter: "blur(68px)",
            transform: `translate3d(${mix(camP, -40, 50)}px, ${mix(camP, -10, 24)}px, 0)`,
          }}
        />
        <div
          style={{
            position: "absolute",
            right: "-6%",
            bottom: "-22%",
            width: 1050,
            height: 820,
            borderRadius: "9999px",
            background: "radial-gradient(circle, rgba(251,146,60,0.28) 0%, rgba(244,114,182,0.22) 44%, transparent 72%)",
            filter: "blur(72px)",
            transform: `translate3d(${mix(camP, 30, -45)}px, 0, 0)`,
          }}
        />

        {/* Subtle geometric depth rings moving opposite camera */}
        <AbsoluteFill
          style={{
            alignItems: "center",
            justifyContent: "center",
            transform: `scale(${camScale.toFixed(4)})`,
          }}
        >
          {/* Beat A: "Meet Vaani!" + Huge True 3D Iridescent Orb */}
          <div
            style={{
              position: "absolute",
              display: "flex",
              alignItems: "center",
              gap: 48,
              opacity: t1In * (1 - t1Out),
              transform: `translate3d(${mix(t1Out, 0, -140)}px, ${mix(t1In, 40, 0)}px, 0)`,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 132,
                  fontWeight: 700,
                  letterSpacing: "-0.05em",
                  color: "#0f172a",
                  lineHeight: 0.96,
                }}
              >
                Meet <span style={{ color: "#4f46e5" }}>Vaani</span>.
              </div>
              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 32,
                  fontWeight: 500,
                  color: "rgba(15,23,42,0.62)",
                  letterSpacing: "-0.015em",
                }}
              >
                Built for Windows • Powered by your voice
              </div>
            </div>

            <div style={{ transform: `scale(${mix(orbEnter, 0.65, 1)})` }}>
              <HeroOrb3D size={440} mood="pearl" energy={1.15} />
            </div>
          </div>

          {/* Beat B: Unobstructed Glowing 3D Orb + Crisp Brand Mark + Wordmark */}
          <div
            style={{
              position: "absolute",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 24,
              opacity: t2In,
              transform: `translate3d(0, ${mix(t2In, 56, 0)}px, 0) scale(${mix(t2In, 0.88, 1)})`,
            }}
          >
            <HeroOrb3D size={380} mood="pearl" energy={1.32} spinOffset={1.2} />

            <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <div
                style={{
                  padding: 12,
                  borderRadius: 20,
                  background: "rgba(15,23,42,0.92)",
                  boxShadow: "0 16px 36px rgba(15,23,42,0.28)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <VaaniMark size={44} framed={false} />
              </div>
              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 82,
                  fontWeight: 700,
                  letterSpacing: "-0.045em",
                  color: "#0f172a",
                  textAlign: "center",
                  lineHeight: 1.05,
                }}
              >
                Your AI voice workspace.
              </div>
            </div>
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    </CinemaSceneShell>
  );
};
