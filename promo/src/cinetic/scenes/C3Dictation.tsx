import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, at, logScale, mix, springAt } from "../motion";
import { CinemaSceneShell, OversizedCursor } from "../CinemaStage";
import { HeroOrb3D } from "../HeroOrb3D";
import { FloatingPill } from "../../components/FloatingPill";
import { KeyCap } from "../../components/KeyCap";
import { FONTS } from "../../theme";

const SPOKEN = "Bhai kal 10 baje client review rakhte hain, slide deck ready hai!";
const TYPED = "Let's schedule the client review for 10 AM tomorrow — slide deck is ready.";

const APPS = [
  { src: "logos/slack.svg", name: "Slack" },
  { src: "logos/gmail.svg", name: "Gmail" },
  { src: "logos/visual-studio-code.svg", name: "VS Code" },
  { src: "logos/whatsapp.svg", name: "WhatsApp" },
] as const;

export const C3Dictation: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const pressAt = 22;
  const releaseAt = Math.round(duration * 0.56);
  const typeStart = releaseAt + 2;
  const typeEnd = Math.min(duration - 16, typeStart + 56);
  const isListening = frame >= pressAt && frame < releaseAt;

  // Dynamic 3D camera choreography: establishes wide -> pushes toward Right Alt -> glides right to typed result!
  const camX =
    frame < releaseAt
      ? mix(at(frame, 0, releaseAt, EASE.smoothInOut), 0, -90)
      : mix(at(frame, releaseAt, duration - releaseAt, EASE.expoOut), -90, 68);
  const camZoom =
    frame < releaseAt
      ? logScale(0.95, 1.07, at(frame, 0, releaseAt, EASE.smoothInOut))
      : logScale(1.07, 1.12, at(frame, releaseAt, duration - releaseAt, EASE.expoOut));
  const camRy =
    frame < releaseAt
      ? mix(at(frame, 0, releaseAt, EASE.smoothInOut), -7, 4)
      : mix(at(frame, releaseAt, duration - releaseAt, EASE.expoOut), 4, -3);

  const typedChars = Math.round(at(frame, typeStart, typeEnd - typeStart, EASE.linear) * TYPED.length);
  const spokenChars = Math.round(at(frame, pressAt + 4, releaseAt - pressAt - 8, EASE.linear) * SPOKEN.length);
  const stageIn = springAt(frame, fps, 2);

  return (
    <CinemaSceneShell duration={duration} enter="whip-left" exit="whip-left">
      <AbsoluteFill
        style={{
          background: "linear-gradient(170deg, #050a1a 0%, #0b193f 56%, #132559 100%)",
          overflow: "hidden",
          perspective: 1800,
        }}
      >
        {/* Aurora amber bottom wave */}
        <div
          style={{
            position: "absolute",
            left: "-12%",
            right: "-12%",
            bottom: "-20%",
            height: 560,
            borderRadius: "9999px",
            background:
              "radial-gradient(ellipse at 50% 60%, rgba(251,146,60,0.56) 0%, rgba(244,114,182,0.3) 42%, rgba(34,211,238,0.16) 68%, transparent 82%)",
            filter: "blur(56px)",
          }}
        />
        <div
          style={{
            position: "absolute",
            right: "-10%",
            top: "-18%",
            width: 1000,
            height: 660,
            borderRadius: "9999px",
            background: "radial-gradient(circle, rgba(96,165,250,0.42) 0%, transparent 72%)",
            filter: "blur(60px)",
          }}
        />

        {/* Continuous 3D camera stage */}
        <AbsoluteFill
          style={{
            alignItems: "center",
            justifyContent: "center",
            transformStyle: "preserve-3d",
            transform: `scale(${camZoom.toFixed(4)}) rotateY(${camRy.toFixed(2)}deg) rotateX(4deg) translate3d(${(-camX).toFixed(1)}px, 0, 0)`,
          }}
        >
          {/* Elevated translucent glass workspace */}
          <div
            style={{
              width: 1420,
              borderRadius: 38,
              padding: "40px 48px",
              background: "linear-gradient(165deg, rgba(15, 23, 42, 0.92) 0%, rgba(23, 30, 56, 0.94) 100%)",
              border: "1.5px solid rgba(255,255,255,0.2)",
              boxShadow: "0 48px 110px rgba(15,23,42,0.42), inset 0 1px 0 rgba(255,255,255,0.2)",
              opacity: stageIn,
              transform: `translateZ(0px) translateY(${mix(stageIn, 60, 0)}px)`,
              display: "flex",
              flexDirection: "column",
              gap: 30,
            }}
          >
            {/* App dock strip with REAL full-color logos */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                {APPS.map((a, i) => (
                  <div
                    key={a.name}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "9px 18px",
                      borderRadius: 999,
                      background: i === 0 ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.06)",
                      border: i === 0 ? "1px solid rgba(251,191,36,0.65)" : "1px solid rgba(255,255,255,0.1)",
                    }}
                  >
                    <Img src={staticFile(a.src)} style={{ width: 22, height: 22, objectFit: "contain" }} />
                    <span style={{ fontFamily: FONTS.display, fontSize: 16, color: "#f8fafc", fontWeight: 500 }}>
                      {a.name}
                    </span>
                  </div>
                ))}
              </div>

              <span
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 15,
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                  padding: "8px 16px",
                  borderRadius: 999,
                  background: isListening ? "rgba(244,63,94,0.24)" : "rgba(52,211,153,0.22)",
                  color: isListening ? "#fecdd3" : "#a7f3d0",
                }}
              >
                {isListening ? "● LISTENING" : frame >= typeStart ? "✓ TYPED LIVE" : "READY"}
              </span>
            </div>

            {/* Split: 3D Reactive Orb + Keycap | Live Input -> Clean English */}
            <div style={{ display: "grid", gridTemplateColumns: "340px 1fr", gap: 40, alignItems: "center" }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
                <HeroOrb3D size={265} mood="sunset" energy={isListening ? 1.6 : 0.85} />
                <KeyCap
                  label="Right Alt"
                  caption={isListening ? "HOLDING" : "RELEASE"}
                  enterFrame={4}
                  pressFrame={pressAt}
                  releaseFrame={releaseAt}
                  width={290}
                  height={98}
                />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
                <div
                  style={{
                    borderRadius: 22,
                    padding: "22px 26px",
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.12)",
                  }}
                >
                  <div style={{ fontFamily: FONTS.display, fontSize: 13, color: "#fde68a", fontWeight: 700, letterSpacing: "0.08em", marginBottom: 8 }}>
                    SPOKEN (HINGLISH)
                  </div>
                  <div style={{ fontFamily: FONTS.display, fontSize: 27, color: "rgba(255,255,255,0.78)", minHeight: 40 }}>
                    {spokenChars > 0 ? `“${SPOKEN.slice(0, spokenChars)}”` : "Hold Right Alt & speak..."}
                  </div>
                </div>

                <div
                  style={{
                    borderRadius: 24,
                    padding: "28px 30px",
                    background: "linear-gradient(120deg, rgba(56,189,248,0.16), rgba(167,139,250,0.14))",
                    border: frame >= typeStart ? "2px solid rgba(251,191,36,0.78)" : "1px solid rgba(255,255,255,0.12)",
                    boxShadow: frame >= typeStart ? "0 0 48px rgba(251,146,60,0.22)" : undefined,
                    minHeight: 132,
                  }}
                >
                  <div style={{ fontFamily: FONTS.display, fontSize: 13, color: "#7dd3fc", fontWeight: 700, letterSpacing: "0.08em", marginBottom: 10 }}>
                    TYPED INSTANTLY AT CURSOR
                  </div>
                  <div style={{ fontFamily: FONTS.display, fontSize: 33, fontWeight: 600, color: "#ffffff", lineHeight: 1.3 }}>
                    {TYPED.slice(0, typedChars)}
                    {frame >= typeStart && (
                      <span style={{ display: "inline-block", width: 4, height: 32, background: "#fbbf24", marginLeft: 4, verticalAlign: "middle" }} />
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "center" }}>
              <FloatingPill
                enterFrame={pressAt - 4}
                listening={isListening}
                speechStartFrame={pressAt}
                languageLabel="Hinglish → EN"
                toneLabel="Clean"
                scale={0.96}
              />
            </div>
          </div>
        </AbsoluteFill>

        <OversizedCursor
          waypoints={[
            { frame: 4, x: 560, y: 1200 },
            { frame: pressAt, x: 520, y: 690, click: true },
            { frame: releaseAt, x: 1120, y: 580, click: true },
            { frame: duration - 12, x: 2050, y: 560 },
          ]}
        />
      </AbsoluteFill>
    </CinemaSceneShell>
  );
};
