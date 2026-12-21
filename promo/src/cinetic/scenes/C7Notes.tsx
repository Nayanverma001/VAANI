import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, at, logScale, mix, springAt } from "../motion";
import { CinemaSceneShell } from "../CinemaStage";
import { FONTS } from "../../theme";

export const C7Notes: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const camP = at(frame, 0, duration, EASE.smoothInOut);
  const camZoom = logScale(0.96, 1.06, camP);
  const boardIn = springAt(frame, fps, 2);
  const autoAt = Math.round(duration * 0.48);
  const autoIn = springAt(frame, fps, autoAt);

  return (
    <CinemaSceneShell duration={duration} enter="zoom-in" exit="inverse-zoom">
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
            background: "radial-gradient(ellipse at 50% 60%, rgba(251,146,60,0.5) 0%, rgba(45,212,191,0.2) 55%, transparent 76%)",
            filter: "blur(56px)",
          }}
        />

        <div
          style={{
            position: "absolute",
            top: 52,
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
          Instant summaries. <span style={{ color: "#22d3ee" }}>Zero-hotkey autocorrect.</span>
        </div>

        <AbsoluteFill
          style={{
            alignItems: "center",
            justifyContent: "center",
            paddingTop: 32,
            gap: 28,
            transform: `scale(${camZoom.toFixed(4)}) rotateX(${mix(camP, 5, 0).toFixed(2)}deg)`,
          }}
        >
          <div
            style={{
              width: 1440,
              borderRadius: 34,
              padding: "40px 46px",
              background: "#ffffff",
              border: "1px solid rgba(15,23,42,0.09)",
              boxShadow: "0 42px 100px rgba(15,23,42,0.16)",
              opacity: boardIn,
              transform: `translateY(${mix(boardIn, 40, 0)}px)`,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 26 }}>
              <div>
                <div style={{ fontFamily: FONTS.display, fontSize: 14, fontWeight: 700, color: "#059669", letterSpacing: "0.08em" }}>
                  MEETING COMPLETE • EXPORT READY
                </div>
                <div style={{ fontFamily: FONTS.display, fontSize: 36, fontWeight: 700, color: "#0f172a", marginTop: 4 }}>
                  Product Launch Sync
                </div>
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                {["Copy", "Markdown", "PDF"].map((label) => (
                  <span
                    key={label}
                    style={{
                      fontFamily: FONTS.display,
                      fontSize: 16,
                      fontWeight: 600,
                      padding: "10px 20px",
                      borderRadius: 999,
                      background: "#0f172a",
                      color: "#fff",
                    }}
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
              <div style={{ borderRadius: 22, padding: 28, background: "#f8fafc", border: "1px solid rgba(15,23,42,0.07)" }}>
                <div style={{ fontFamily: FONTS.display, fontSize: 14, fontWeight: 700, color: "#d97706", letterSpacing: "0.08em", marginBottom: 14 }}>
                  KEY DECISIONS
                </div>
                {["Ship v0.3.0 installer on Friday", "Keep Hinglish & native script toggles", "Enable local offline Whisper mode"].map((line, i) => {
                  const p = springAt(frame, fps, 10 + i * 7);
                  return (
                    <div
                      key={line}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        fontFamily: FONTS.display,
                        fontSize: 23,
                        fontWeight: 500,
                        color: "#0f172a",
                        marginBottom: 12,
                        opacity: p,
                        transform: `translateX(${mix(p, -24, 0)}px)`,
                      }}
                    >
                      <span style={{ color: "#059669", fontWeight: 800 }}>✓</span>
                      {line}
                    </div>
                  );
                })}
              </div>

              <div style={{ borderRadius: 22, padding: 28, background: "#f8fafc", border: "1px solid rgba(15,23,42,0.07)" }}>
                <div style={{ fontFamily: FONTS.display, fontSize: 14, fontWeight: 700, color: "#2563eb", letterSpacing: "0.08em", marginBottom: 14 }}>
                  ACTION ITEMS
                </div>
                {[
                  { task: "Finalize launch film & README", who: "Nayan" },
                  { task: "Share Windows build for QA", who: "Team" },
                  { task: "Verify free API onboarding", who: "QA" },
                ].map((item, i) => {
                  const p = springAt(frame, fps, 16 + i * 7);
                  return (
                    <div
                      key={item.task}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        fontFamily: FONTS.display,
                        fontSize: 22,
                        fontWeight: 500,
                        color: "#0f172a",
                        marginBottom: 12,
                        opacity: p,
                      }}
                    >
                      <span>• {item.task}</span>
                      <span style={{ fontSize: 14, fontWeight: 700, padding: "5px 14px", borderRadius: 99, background: "#dbeafe", color: "#1d4ed8" }}>
                        {item.who}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Crisp auto-correct live pill */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 22,
              padding: "20px 38px",
              borderRadius: 999,
              background: "#0f172a",
              boxShadow: "0 24px 56px rgba(5,150,105,0.28)",
              opacity: autoIn,
              transform: `translateY(${mix(autoIn, 40, 0)}px) scale(${mix(autoIn, 0.9, 1)})`,
            }}
          >
            <span style={{ fontFamily: FONTS.display, fontSize: 15, fontWeight: 700, color: "#34d399", letterSpacing: "0.1em" }}>
              AUTOCORRECT • LIVE
            </span>
            <span style={{ fontFamily: FONTS.display, fontSize: 24, color: "rgba(255,255,255,0.45)", textDecoration: "line-through" }}>bock</span>
            <span style={{ color: "#34d399", fontSize: 24, fontWeight: 700 }}>→</span>
            <span style={{ fontFamily: FONTS.display, fontSize: 24, color: "#fff", fontWeight: 700 }}>block</span>
            <span style={{ color: "rgba(255,255,255,0.25)" }}>|</span>
            <span style={{ fontFamily: FONTS.display, fontSize: 24, color: "rgba(255,255,255,0.45)", textDecoration: "line-through" }}>thankyou</span>
            <span style={{ color: "#34d399", fontSize: 24, fontWeight: 700 }}>→</span>
            <span style={{ fontFamily: FONTS.display, fontSize: 24, color: "#fff", fontWeight: 700 }}>thank you</span>
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    </CinemaSceneShell>
  );
};
