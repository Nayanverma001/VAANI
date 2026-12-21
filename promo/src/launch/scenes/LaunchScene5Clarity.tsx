import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FONTS, SPRINGS } from "../../theme";
import { Cursor } from "../../components/Cursor";
import { LaunchBackdrop } from "../LaunchBackdrop";

const LEVELS = ["Hinglish", "Hindi", "Plain", "Simple"] as const;

export const LaunchScene5Clarity: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({ frame: Math.max(0, frame - 4), fps, config: SPRINGS.smooth });
  const highlightPct = interpolate(frame, [16, 46], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const popupAt = Math.round(duration * 0.34);
  const popupIn = spring({ frame: Math.max(0, frame - popupAt), fps, config: SPRINGS.bouncy });

  const levelIdx = Math.min(
    3,
    Math.floor(
      interpolate(frame, [popupAt + 14, duration - 16], [0, 3.2], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    )
  );

  const explanations = [
    "Simple matlab: Agar aap payment late karte ho, toh vendor 15 din baad access pause kar sakta hai — data delete nahi hoga.",
    "सरल शब्दों में: भुगतान में देरी होने पर 15 दिनों बाद सेवा रोकी जा सकती है, लेकिन आपका डेटा सुरक्षित रहेगा।",
    "Plain English: If payment is overdue by 15 days, service may pause — your data stays safe.",
    "Think of it like Wi-Fi recharge: miss the bill for 15 days and it pauses, nothing gets erased.",
  ] as const;

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <LaunchBackdrop variant="sunset-horizon" />

      <div
        style={{
          position: "absolute",
          top: 64,
          left: 0,
          right: 0,
          textAlign: "center",
          fontFamily: FONTS.display,
          fontSize: 52,
          fontWeight: 600,
          letterSpacing: "-0.03em",
          color: "#ffffff",
        }}
      >
        Highlight anything. Press <span style={{ color: "#38bdf8" }}>Alt + Q</span> for Clarity.
      </div>

      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingTop: 34 }}>
        <div
          style={{
            width: 1460,
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 36,
            alignItems: "center",
            opacity: cardIn,
            transform: `translateY(${interpolate(cardIn, [0, 1], [30, 0])}px)`,
          }}
        >
          {/* Left: Complex document text getting highlighted */}
          <div
            style={{
              borderRadius: 28,
              padding: 38,
              background: "rgba(15, 19, 32, 0.88)",
              border: "1px solid rgba(255,255,255,0.12)",
              boxShadow: "0 30px 70px rgba(0,0,0,0.58)",
              fontFamily: FONTS.display,
            }}
          >
            <div style={{ fontSize: 15, color: "rgba(248,250,252,0.48)", marginBottom: 18, letterSpacing: "0.06em" }}>
              SERVICE AGREEMENT • SECTION 8.4
            </div>
            <div style={{ fontSize: 27, color: "rgba(248,250,252,0.82)", lineHeight: 1.55 }}>
              In the event of non-remittance exceeding{" "}
              <span
                style={{
                  backgroundImage: "linear-gradient(90deg, rgba(56,189,248,0.42), rgba(167,139,250,0.42))",
                  backgroundRepeat: "no-repeat",
                  backgroundSize: `${highlightPct}% 100%`,
                  padding: "2px 6px",
                  borderRadius: 8,
                  color: "#fff",
                }}
              >
                fifteen (15) calendar days post-maturity, Licensor reserves discretionary suspension rights without forfeiture of stored customer artifacts.
              </span>
            </div>

            {/* Alt+Q badge pulse */}
            <div style={{ marginTop: 28, display: "flex", alignItems: "center", gap: 14 }}>
              <span
                style={{
                  padding: "10px 22px",
                  borderRadius: 14,
                  background: frame >= popupAt ? "rgba(56,189,248,0.22)" : "rgba(255,255,255,0.08)",
                  border: frame >= popupAt ? "1.5px solid #38bdf8" : "1px solid rgba(255,255,255,0.16)",
                  color: "#e0f2fe",
                  fontWeight: 700,
                  fontSize: 20,
                  boxShadow: frame >= popupAt ? "0 0 28px rgba(56,189,248,0.36)" : undefined,
                }}
              >
                Alt + Q
              </span>
              <span style={{ fontSize: 18, color: "rgba(248,250,252,0.58)" }}>
                Works on PDFs, Chrome, VS Code &amp; error logs
              </span>
            </div>
          </div>

          {/* Right: Floating Clarity explanation card */}
          <div
            style={{
              borderRadius: 30,
              padding: 36,
              background: "linear-gradient(160deg, rgba(24, 30, 52, 0.94) 0%, rgba(14, 18, 32, 0.96) 100%)",
              border: "1px solid rgba(56, 189, 248, 0.45)",
              boxShadow: "0 34px 80px rgba(0,0,0,0.68), 0 0 46px rgba(56,189,248,0.2)",
              opacity: Math.min(1, popupIn),
              transform: `scale(${interpolate(popupIn, [0, 1], [0.9, 1])}) translateY(${interpolate(popupIn, [0, 1], [24, 0])}px)`,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 22 }}>
              <div style={{ fontFamily: FONTS.display, fontSize: 26, fontWeight: 700, color: "#f8fafc" }}>
                ✦ Clarity
              </div>
              <span style={{ fontFamily: FONTS.display, fontSize: 13, color: "#7dd3fc", padding: "5px 12px", borderRadius: 99, background: "rgba(56,189,248,0.14)" }}>
                Zero History Saved
              </span>
            </div>

            {/* 4 renamed minimalist chips */}
            <div style={{ display: "flex", gap: 10, marginBottom: 24 }}>
              {LEVELS.map((lvl, idx) => (
                <span
                  key={lvl}
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 16,
                    fontWeight: 600,
                    padding: "8px 18px",
                    borderRadius: 999,
                    background: idx === levelIdx ? "#38bdf8" : "rgba(255,255,255,0.08)",
                    color: idx === levelIdx ? "#082f49" : "rgba(248,250,252,0.75)",
                  }}
                >
                  {lvl}
                </span>
              ))}
            </div>

            <div
              style={{
                fontFamily: levelIdx === 1 ? FONTS.devanagari : FONTS.display,
                fontSize: 28,
                lineHeight: 1.48,
                color: "#f8fafc",
                fontWeight: 500,
                minHeight: 140,
              }}
            >
              {explanations[levelIdx]}
            </div>
          </div>
        </div>
      </AbsoluteFill>

      <Cursor
        waypoints={[
          { frame: 14, x: 420, y: 490 },
          { frame: 46, x: 760, y: 545, click: true },
          { frame: popupAt + 18, x: 1120, y: 410, click: true },
        ]}
      />
    </AbsoluteFill>
  );
};
