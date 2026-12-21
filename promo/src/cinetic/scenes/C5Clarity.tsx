import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, at, logScale, mix, springAt } from "../motion";
import { CinemaSceneShell, OversizedCursor } from "../CinemaStage";
import { FONTS } from "../../theme";

const LEVELS = ["Hinglish", "Hindi", "Plain", "Simple"] as const;
const TEXTS = [
  "Simple matlab: 15 din payment late hua toh access pause hoga — data safe rahega!",
  "सरल शब्दों में: 15 दिन देरी पर सेवा रुकेगी, डेटा सुरक्षित रहेगा।",
  "Plain English: Late by 15 days? Service pauses; your files stay safe.",
  "Just like Wi-Fi recharge: pause hota hai, delete kuch nahi!",
] as const;

export const C5Clarity: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const tapAt = Math.round(duration * 0.34);
  const highlightPct = at(frame, 8, tapAt - 12, EASE.smoothInOut) * 100;
  const popup = springAt(frame, fps, tapAt);
  const camP = at(frame, 0, duration, EASE.smoothInOut);
  const camZoom = logScale(1.06, 0.98, camP);
  const camX = mix(at(frame, tapAt - 4, 24, EASE.expoOut), -160, 0);

  const lvlIdx = Math.min(3, Math.floor(at(frame, tapAt + 12, duration - tapAt - 22, EASE.linear) * 3.4));

  return (
    <CinemaSceneShell duration={duration} enter="zoom-in" exit="whip-left">
      <AbsoluteFill
        style={{
          background: "linear-gradient(170deg, #050a1a 0%, #0b193f 56%, #132559 100%)",
          overflow: "hidden",
          perspective: 1800,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: "-12%",
            right: "-12%",
            bottom: "-20%",
            height: 540,
            borderRadius: "9999px",
            background: "radial-gradient(ellipse at 50% 60%, rgba(251,146,60,0.5) 0%, rgba(34,211,238,0.2) 55%, transparent 76%)",
            filter: "blur(56px)",
          }}
        />

        <div
          style={{
            position: "absolute",
            top: 56,
            left: 0,
            right: 0,
            textAlign: "center",
            fontFamily: FONTS.display,
            fontSize: 54,
            fontWeight: 700,
            letterSpacing: "-0.035em",
            color: "#ffffff",
          }}
        >
          Highlight. Tap <span style={{ color: "#22d3ee" }}>Alt + Q</span>. Instant Clarity.
        </div>

        <AbsoluteFill
          style={{
            alignItems: "center",
            justifyContent: "center",
            paddingTop: 34,
            transform: `scale(${camZoom.toFixed(4)}) translate3d(${(-camX).toFixed(1)}px, 0, 0)`,
          }}
        >
          <div style={{ width: 1520, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 40, alignItems: "center" }}>
            {/* Source document card */}
            <div
              style={{
                borderRadius: 30,
                padding: 42,
                background: "#ffffff",
                border: "1px solid rgba(15,23,42,0.1)",
                boxShadow: "0 36px 80px rgba(15,23,42,0.16)",
                fontFamily: FONTS.display,
                transform: "rotateY(4deg)",
              }}
            >
              <div style={{ fontSize: 14, fontWeight: 700, color: "#64748b", letterSpacing: "0.08em", marginBottom: 18 }}>
                SERVICE AGREEMENT • § 8.4
              </div>
              <div style={{ fontSize: 28, color: "#1e293b", lineHeight: 1.56, fontWeight: 500 }}>
                In the event of non-remittance exceeding{" "}
                <span
                  style={{
                    backgroundImage: "linear-gradient(90deg, rgba(56,189,248,0.45), rgba(129,140,248,0.45))",
                    backgroundRepeat: "no-repeat",
                    backgroundSize: `${highlightPct.toFixed(1)}% 100%`,
                    borderRadius: 8,
                    padding: "2px 6px",
                  }}
                >
                  fifteen (15) calendar days post-maturity, Licensor reserves suspension rights without forfeiture of stored artifacts.
                </span>
              </div>
              <div style={{ marginTop: 28, display: "flex", alignItems: "center", gap: 14 }}>
                <span
                  style={{
                    padding: "12px 24px",
                    borderRadius: 14,
                    background: frame >= tapAt ? "#2563eb" : "#0f172a",
                    color: "#ffffff",
                    fontWeight: 700,
                    fontSize: 20,
                    transform: `scale(${frame >= tapAt && frame < tapAt + 6 ? 0.92 : 1})`,
                    boxShadow: frame >= tapAt ? "0 12px 30px rgba(37,99,235,0.42)" : undefined,
                  }}
                >
                  Alt + Q
                </span>
                <span style={{ fontSize: 18, color: "#475569", fontWeight: 500 }}>
                  Works over PDFs, Chrome &amp; VS Code
                </span>
              </div>
            </div>

            {/* Clarity frosted explanation card unfolding directly from Alt+Q */}
            <div
              style={{
                borderRadius: 32,
                padding: 40,
                background: "linear-gradient(160deg, rgba(15, 23, 42, 0.96) 0%, rgba(30, 41, 79, 0.95) 100%)",
                border: "2px solid rgba(56,189,248,0.6)",
                boxShadow: "0 42px 100px rgba(37,99,235,0.28)",
                opacity: popup,
                transform: `perspective(1200px) rotateY(${mix(popup, -18, -3)}deg) scale(${mix(popup, 0.86, 1)}) translateX(${mix(popup, -40, 0)}px)`,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
                <div style={{ fontFamily: FONTS.display, fontSize: 28, fontWeight: 700, color: "#ffffff" }}>
                  ✦ Clarity
                </div>
                <span style={{ fontFamily: FONTS.display, fontSize: 13, color: "#7dd3fc", padding: "6px 14px", borderRadius: 99, background: "rgba(56,189,248,0.16)" }}>
                  Zero History Saved
                </span>
              </div>

              <div style={{ display: "flex", gap: 10, marginBottom: 26 }}>
                {LEVELS.map((l, i) => (
                  <span
                    key={l}
                    style={{
                      fontFamily: FONTS.display,
                      fontSize: 16,
                      fontWeight: 700,
                      padding: "9px 20px",
                      borderRadius: 999,
                      background: i === lvlIdx ? "#38bdf8" : "rgba(255,255,255,0.1)",
                      color: i === lvlIdx ? "#082f49" : "rgba(255,255,255,0.78)",
                    }}
                  >
                    {l}
                  </span>
                ))}
              </div>

              <div
                style={{
                  fontFamily: lvlIdx === 1 ? FONTS.devanagari : FONTS.display,
                  fontSize: 30,
                  lineHeight: 1.46,
                  fontWeight: 500,
                  color: "#f8fafc",
                  minHeight: 140,
                }}
              >
                {TEXTS[lvlIdx]}
              </div>
            </div>
          </div>
        </AbsoluteFill>

        <OversizedCursor
          waypoints={[
            { frame: 2, x: 300, y: 1200 },
            { frame: tapAt - 8, x: 640, y: 615 },
            { frame: tapAt, x: 350, y: 695, click: true },
            { frame: tapAt + 24, x: 380, y: 745 },
            { frame: duration - 18, x: 320, y: 1220 },
          ]}
        />
      </AbsoluteFill>
    </CinemaSceneShell>
  );
};
