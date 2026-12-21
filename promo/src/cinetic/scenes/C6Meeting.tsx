import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, at, logScale, mix, springAt } from "../motion";
import { CinemaSceneShell } from "../CinemaStage";
import { HeroOrb3D } from "../HeroOrb3D";
import { FONTS } from "../../theme";

const LINES = [
  { who: "Speaker 1 • hi-IN", orig: "हम शुक्रवार तक नया वर्ज़न लॉन्च कर देंगे।", trans: "We'll launch the new version by Friday.", pill: "Female voice", col: "#f472b6", at: 8 },
  { who: "Me • en-IN", orig: "Perfect — I'll send the release build tonight.", trans: "बिल्कुल — मैं आज रात बिल्ड भेज दूँगा।", pill: "Outgoing", col: "#38bdf8", at: 48 },
  { who: "Speaker 2 • hi-IN", orig: "क्या टेस्टिंग पूरी हो गई है?", trans: "Has testing wrapped cleanly?", pill: "Male voice", col: "#fbbf24", at: 96 },
] as const;

export const C6Meeting: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const camP = at(frame, 0, duration, EASE.smoothInOut);
  const camZoom = logScale(0.95, 1.07, camP);
  const camRy = mix(camP, 5, -4);
  const cardIn = springAt(frame, fps, 2);

  return (
    <CinemaSceneShell duration={duration} enter="whip-left" exit="zoom-in">
      <AbsoluteFill
        style={{
          background: "linear-gradient(170deg, #050a1a 0%, #0b193f 56%, #132559 100%)",
          overflow: "hidden",
          perspective: 1800,
        }}
      >
        {/* Flowing amber aurora bottom flare */}
        <div
          style={{
            position: "absolute",
            left: "-10%",
            right: "-10%",
            bottom: "-20%",
            height: 540,
            borderRadius: "9999px",
            background: "radial-gradient(ellipse at 50% 60%, rgba(251,146,60,0.52) 0%, rgba(244,114,182,0.28) 44%, rgba(34,211,238,0.18) 68%, transparent 80%)",
            filter: "blur(58px)",
          }}
        />

        <div
          style={{
            position: "absolute",
            top: 52,
            left: 0,
            right: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 24,
          }}
        >
          <span style={{ fontFamily: FONTS.display, fontSize: 50, fontWeight: 700, color: "#fff", letterSpacing: "-0.03em" }}>
            Live meetings. <span style={{ color: "#f472b6" }}>Zero echo.</span>
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "10px 22px", borderRadius: 99, background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.22)" }}>
            <Img src={staticFile("logos/zoom.wordmark.svg")} style={{ height: 16, filter: "brightness(0) invert(1)" }} />
            <span style={{ width: 1, height: 16, background: "rgba(255,255,255,0.28)" }} />
            <Img src={staticFile("logos/google-meet.svg")} style={{ width: 22, height: 22 }} />
            <span style={{ width: 1, height: 16, background: "rgba(255,255,255,0.28)" }} />
            <Img src={staticFile("logos/microsoft-teams.svg")} style={{ width: 22, height: 22 }} />
          </div>
        </div>

        <AbsoluteFill
          style={{
            alignItems: "center",
            justifyContent: "center",
            paddingTop: 36,
            transformStyle: "preserve-3d",
            transform: `scale(${camZoom.toFixed(4)}) rotateY(${camRy.toFixed(2)}deg)`,
          }}
        >
          <div
            style={{
              width: 1520,
              height: 700,
              borderRadius: 36,
              padding: 34,
              background: "rgba(15, 23, 42, 0.88)",
              border: "1.5px solid rgba(255,255,255,0.18)",
              backdropFilter: "blur(24px)",
              boxShadow: "0 48px 110px rgba(0,0,0,0.58)",
              display: "grid",
              gridTemplateColumns: "0.9fr 1.1fr",
              gap: 30,
              opacity: cardIn,
              transform: `translateY(${mix(cardIn, 40, 0)}px)`,
            }}
          >
            {/* Left: True 3D pulsing meeting interpreter orb */}
            <div
              style={{
                position: "relative",
                borderRadius: 26,
                background: "linear-gradient(145deg, rgba(30,41,59,0.92), rgba(15,23,42,0.96))",
                border: "1px solid rgba(255,255,255,0.12)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div style={{ position: "absolute", top: 20, left: 20, right: 20, display: "flex", justifyContent: "space-between" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "7px 14px", borderRadius: 99, background: "rgba(239,68,68,0.22)", border: "1px solid rgba(239,68,68,0.48)", fontFamily: FONTS.display, fontSize: 14, fontWeight: 700, color: "#fecaca" }}>
                  <span style={{ width: 8, height: 8, borderRadius: 99, background: "#ef4444" }} />
                  LIVE • TWO-WAY
                </span>
                <span style={{ padding: "7px 14px", borderRadius: 99, background: "rgba(52,211,153,0.2)", border: "1px solid rgba(52,211,153,0.5)", fontFamily: FONTS.display, fontSize: 14, fontWeight: 700, color: "#a7f3d0" }}>
                  Echo Guard ✓
                </span>
              </div>

              <HeroOrb3D size={390} mood="meeting" energy={1.45} />

              <div style={{ position: "absolute", bottom: 20, left: 20, right: 20, padding: "14px 20px", borderRadius: 16, background: "rgba(0,0,0,0.42)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontFamily: FONTS.display, fontSize: 18, fontWeight: 600, color: "#fff" }}>
                    Male &amp; Female Voice Matching
                  </div>
                  <div style={{ fontFamily: FONTS.display, fontSize: 14, color: "rgba(255,255,255,0.62)" }}>
                    Gapless WebSocket PCM streaming • Zero audio saved
                  </div>
                </div>
                <span style={{ fontFamily: FONTS.display, fontSize: 13, fontWeight: 700, color: "#38bdf8" }}>
                  22 kHz
                </span>
              </div>
            </div>

            {/* Right: Live streaming bilingual caption feed */}
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
              {LINES.map((row) => {
                const p = springAt(frame, fps, row.at);
                if (frame < row.at - 1) return null;
                return (
                  <div
                    key={row.who}
                    style={{
                      borderRadius: 22,
                      padding: "22px 26px",
                      background: "rgba(255,255,255,0.07)",
                      border: `1.5px solid ${row.col}77`,
                      boxShadow: `0 18px 40px rgba(0,0,0,0.28)`,
                      opacity: p,
                      transform: `translate3d(${mix(p, 70, 0)}px, 0, 0)`,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                      <span style={{ fontFamily: FONTS.display, fontSize: 16, fontWeight: 700, color: row.col }}>
                        {row.who}
                      </span>
                      <span style={{ fontFamily: FONTS.display, fontSize: 13, fontWeight: 600, padding: "4px 12px", borderRadius: 99, background: `${row.col}28`, color: "#fff" }}>
                        {row.pill}
                      </span>
                    </div>
                    <div style={{ fontFamily: FONTS.devanagari, fontSize: 19, color: "rgba(255,255,255,0.62)" }}>
                      {row.orig}
                    </div>
                    <div style={{ fontFamily: FONTS.devanagari, fontSize: 27, fontWeight: 600, color: "#fff", marginTop: 4 }}>
                      {row.trans}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    </CinemaSceneShell>
  );
};
