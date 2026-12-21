import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, at, logScale, mix, springAt } from "../../cinetic/motion";
import { CinemaSceneShell } from "../../cinetic/CinemaStage";
import { HeroOrb3D } from "../../cinetic/HeroOrb3D";
import { VaaniMark } from "../../components/VaaniOrb";
import { FONTS } from "../../theme";

export const O2Reveal: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const split = Math.round(duration * 0.48);
  const beat2 = frame >= split;
  const orbIn = springAt(frame, fps, 0);
  const textIn = springAt(frame, fps, 6);
  const shotIn = springAt(frame, fps, split);
  const shotZoom = logScale(0.92, 1.06, at(frame, split, duration - split, EASE.smoothInOut));

  return (
    <CinemaSceneShell duration={duration} enter="zoom-in" exit="whip-left">
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(145deg, #ffffff 0%, #eef2ff 44%, #fff1f2 82%, #fefce8 100%)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: "12%",
            top: "-18%",
            width: 1100,
            height: 760,
            borderRadius: "9999px",
            background: "radial-gradient(circle, rgba(56,189,248,0.34) 0%, rgba(167,139,250,0.18) 45%, transparent 72%)",
            filter: "blur(68px)",
          }}
        />
        <div
          style={{
            position: "absolute",
            right: "-6%",
            bottom: "-18%",
            width: 1000,
            height: 740,
            borderRadius: "9999px",
            background: "radial-gradient(circle, rgba(251,146,60,0.28) 0%, rgba(244,114,182,0.2) 45%, transparent 72%)",
            filter: "blur(68px)",
          }}
        />

        {!beat2 ? (
          <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 46, flexDirection: "row" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 14, opacity: textIn, transform: `translateX(${mix(textIn, -46, 0)}px)` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                <div style={{ padding: 12, borderRadius: 20, background: "#0f172a", display: "flex" }}>
                  <VaaniMark size={44} framed={false} />
                </div>
                <span style={{ fontFamily: FONTS.display, fontSize: 128, fontWeight: 700, letterSpacing: "-0.05em", color: "#0f172a", lineHeight: 0.96 }}>
                  Meet <span style={{ color: "#4f46e5" }}>Vaani</span>.
                </span>
              </div>
              <div style={{ fontFamily: FONTS.display, fontSize: 32, color: "rgba(15,23,42,0.62)", fontWeight: 500, paddingLeft: 4 }}>
                Your voice — upgraded for Windows.
              </div>
            </div>
            <div style={{ transform: `scale(${mix(orbIn, 0.72, 1)})` }}>
              <HeroOrb3D size={420} mood="pearl" energy={1.25} />
            </div>
          </AbsoluteFill>
        ) : (
          /* Beat 2: Macro 3D sweep straight into the REAL Vaani Daylight Desktop Window */
          <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", perspective: 1800 }}>
            <div
              style={{
                width: 1480,
                borderRadius: 28,
                overflow: "hidden",
                border: "1.5px solid rgba(15,23,42,0.14)",
                boxShadow: "0 48px 120px rgba(15,23,42,0.28)",
                opacity: shotIn,
                transform: `scale(${shotZoom.toFixed(4)}) rotateX(${mix(shotIn, 12, 2).toFixed(2)}deg) rotateY(${mix(at(frame, split, duration - split), -6, 4).toFixed(2)}deg)`,
              }}
            >
              <Img src={staticFile("captures/user/s11-lightfall.jpg")} style={{ width: "100%", display: "block" }} />
            </div>
            {/* Floating caption pill */}
            <div
              style={{
                position: "absolute",
                bottom: 58,
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: "14px 32px",
                borderRadius: 999,
                background: "rgba(15,23,42,0.88)",
                backdropFilter: "blur(18px)",
                boxShadow: "0 20px 50px rgba(0,0,0,0.28)",
                opacity: shotIn,
                transform: `translateY(${mix(shotIn, 28, 0)}px)`,
              }}
            >
              <span style={{ width: 10, height: 10, borderRadius: 99, background: "#34d399" }} />
              <span style={{ fontFamily: FONTS.display, fontSize: 22, fontWeight: 600, color: "#fff" }}>
                Native Windows Desktop • Zero Word Limits
              </span>
            </div>
          </AbsoluteFill>
        )}
      </AbsoluteFill>
    </CinemaSceneShell>
  );
};
