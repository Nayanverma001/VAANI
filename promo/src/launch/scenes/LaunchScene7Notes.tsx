import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FONTS, SPRINGS } from "../../theme";
import { LaunchBackdrop } from "../LaunchBackdrop";

export const LaunchScene7Notes: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const boardIn = spring({ frame: Math.max(0, frame - 2), fps, config: SPRINGS.smooth });
  const zoomScale = interpolate(frame, [0, duration], [0.96, 1.03], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const stripIn = spring({ frame: Math.max(0, frame - Math.round(duration * 0.45)), fps, config: SPRINGS.bouncy });

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <LaunchBackdrop variant="sunset-horizon" />

      <div
        style={{
          position: "absolute",
          top: 56,
          left: 0,
          right: 0,
          textAlign: "center",
          fontFamily: FONTS.display,
          fontSize: 50,
          fontWeight: 600,
          letterSpacing: "-0.03em",
          color: "#ffffff",
        }}
      >
        Clean notes. <span style={{ color: "#34d399" }}>Auto-fixed typing.</span>
      </div>

      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingTop: 26, gap: 26 }}>
        {/* Elevated Meeting Summary Dashboard */}
        <div
          style={{
            width: 1420,
            borderRadius: 32,
            padding: 40,
            background: "linear-gradient(180deg, rgba(16, 20, 34, 0.92) 0%, rgba(10, 13, 22, 0.96) 100%)",
            border: "1px solid rgba(255,255,255,0.12)",
            boxShadow: "0 42px 96px rgba(0,0,0,0.68)",
            opacity: boardIn,
            transform: `scale(${zoomScale.toFixed(4)}) translateY(${interpolate(boardIn, [0, 1], [30, 0])}px)`,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
            <div>
              <div style={{ fontFamily: FONTS.display, fontSize: 14, color: "#34d399", fontWeight: 700, letterSpacing: "0.08em" }}>
                POST-MEETING SUMMARY
              </div>
              <div style={{ fontFamily: FONTS.display, fontSize: 34, fontWeight: 600, color: "#fff", marginTop: 4 }}>
                Product Launch Sync
              </div>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              {["Copy", "Markdown", "PDF"].map((b) => (
                <span
                  key={b}
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 15,
                    fontWeight: 600,
                    padding: "9px 18px",
                    borderRadius: 999,
                    background: "rgba(255,255,255,0.08)",
                    border: "1px solid rgba(255,255,255,0.14)",
                    color: "#f8fafc",
                  }}
                >
                  {b}
                </span>
              ))}
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 22 }}>
            <div style={{ borderRadius: 22, padding: 26, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div style={{ fontFamily: FONTS.display, fontSize: 14, fontWeight: 700, color: "#fbbf24", letterSpacing: "0.08em", marginBottom: 14 }}>
                KEY DECISIONS
              </div>
              {["Ship v0.3.0 installer on Friday", "Keep Hinglish & native script toggles", "Enable local offline Whisper mode"].map((line, i) => {
                const p = spring({ frame: Math.max(0, frame - (12 + i * 10)), fps, config: SPRINGS.snappy });
                return (
                  <div
                    key={line}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      fontFamily: FONTS.display,
                      fontSize: 22,
                      color: "#f8fafc",
                      marginBottom: 12,
                      opacity: p,
                      transform: `translateX(${interpolate(p, [0, 1], [-18, 0])}px)`,
                    }}
                  >
                    <span style={{ color: "#34d399", fontWeight: 700 }}>✓</span>
                    {line}
                  </div>
                );
              })}
            </div>

            <div style={{ borderRadius: 22, padding: 26, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div style={{ fontFamily: FONTS.display, fontSize: 14, fontWeight: 700, color: "#38bdf8", letterSpacing: "0.08em", marginBottom: 14 }}>
                ACTION ITEMS
              </div>
              {[
                { task: "Finalize demo video & README", owner: "Nayan" },
                { task: "Share Windows test build", owner: "Team" },
                { task: "Verify free API onboarding", owner: "QA" },
              ].map((item, i) => {
                const p = spring({ frame: Math.max(0, frame - (20 + i * 10)), fps, config: SPRINGS.snappy });
                return (
                  <div
                    key={item.task}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontFamily: FONTS.display,
                      fontSize: 21,
                      color: "#f8fafc",
                      marginBottom: 12,
                      opacity: p,
                    }}
                  >
                    <span>• {item.task}</span>
                    <span style={{ fontSize: 13, padding: "4px 12px", borderRadius: 99, background: "rgba(56,189,248,0.16)", color: "#7dd3fc" }}>
                      {item.owner}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Zero-hotkey real-time autocorrect pill strip */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 20,
            padding: "18px 34px",
            borderRadius: 999,
            background: "rgba(15, 23, 42, 0.88)",
            border: "1px solid rgba(52, 211, 153, 0.48)",
            boxShadow: "0 20px 50px rgba(0,0,0,0.5), 0 0 32px rgba(52,211,153,0.16)",
            opacity: Math.min(1, stripIn),
            transform: `translateY(${interpolate(stripIn, [0, 1], [24, 0])}px)`,
          }}
        >
          <span style={{ fontFamily: FONTS.display, fontSize: 15, fontWeight: 700, color: "#34d399", letterSpacing: "0.08em" }}>
            ZERO-HOTKEY AUTOCORRECT
          </span>
          <span style={{ fontFamily: FONTS.display, fontSize: 22, color: "rgba(248,250,252,0.45)", textDecoration: "line-through" }}>
            bock
          </span>
          <span style={{ color: "#34d399", fontSize: 22 }}>→</span>
          <span style={{ fontFamily: FONTS.display, fontSize: 22, color: "#fff", fontWeight: 600 }}>
            block
          </span>
          <span style={{ opacity: 0.25, color: "#fff" }}>|</span>
          <span style={{ fontFamily: FONTS.display, fontSize: 22, color: "rgba(248,250,252,0.45)", textDecoration: "line-through" }}>
            thankyou
          </span>
          <span style={{ color: "#34d399", fontSize: 22 }}>→</span>
          <span style={{ fontFamily: FONTS.display, fontSize: 22, color: "#fff", fontWeight: 600 }}>
            thank you
          </span>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
