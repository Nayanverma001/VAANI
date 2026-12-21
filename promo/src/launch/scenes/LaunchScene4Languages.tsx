import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FONTS, SPRINGS } from "../../theme";
import { Cursor } from "../../components/Cursor";
import { LaunchBackdrop } from "../LaunchBackdrop";

const ITEMS = [
  { pair: "हिन्दी → English", desc: "“कल सुबह मिलते हैं” → Let's meet tomorrow morning.", tag: "Casual", font: "devanagari" },
  { pair: "தமிழ் → Hinglish", desc: "“நாளை பேசலாம்” → Kal call pe baat karte hain.", tag: "Roman", font: "tamil" },
  { pair: "मराठी → Formal", desc: "“अहवाल पाठवा” → Please send the updated report.", tag: "Formal", font: "devanagari" },
  { pair: "বাংলা → Clean", desc: "Natural phrasing without literal translation.", tag: "Polished", font: "devanagari" },
  { pair: "తెలుగు → Native", desc: "Crisp native script or effortless English.", tag: "Native", font: "display" },
  { pair: "English → Exact", desc: "Zero filler words, fast technical dictation.", tag: "Exact", font: "display" },
] as const;

export const LaunchScene4Languages: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titleIn = spring({ frame: Math.max(0, frame - 2), fps, config: SPRINGS.smooth });
  const activeIdx = Math.min(
    ITEMS.length - 1,
    Math.floor(interpolate(frame, [16, duration - 24], [0, ITEMS.length - 0.1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }))
  );

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <LaunchBackdrop variant="sunset-horizon" />

      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "grid",
          gridTemplateColumns: "0.85fr 1.15fr",
          alignItems: "center",
          padding: "0 110px",
          gap: 56,
        }}
      >
        {/* Left bold copy mirroring the tilted invite cascade scene */}
        <div
          style={{
            opacity: titleIn,
            transform: `translateY(${interpolate(titleIn, [0, 1], [32, 0])}px)`,
          }}
        >
          <div
            style={{
              display: "inline-block",
              fontFamily: FONTS.display,
              fontSize: 16,
              fontWeight: 700,
              letterSpacing: "0.14em",
              color: "#fbbf24",
              marginBottom: 18,
            }}
          >
            LANGUAGES &amp; TONES
          </div>
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 78,
              fontWeight: 600,
              lineHeight: 1.04,
              letterSpacing: "-0.04em",
              color: "#ffffff",
            }}
          >
            Speak your
            <br />
            language.
            <br />
            <span style={{ color: "#fbbf24" }}>Pick any tone.</span>
          </div>
          <p
            style={{
              marginTop: 26,
              fontFamily: FONTS.display,
              fontSize: 25,
              color: "rgba(248,250,252,0.7)",
              lineHeight: 1.45,
              maxWidth: 500,
            }}
          >
            Native script or Roman Hinglish. Switch between Casual, Formal, Polished, and Exact on the fly.
          </p>
        </div>

        {/* Right cascading tilted stack of frosted glass cards */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 16,
            transform: "perspective(1400px) rotateY(-12deg) rotateZ(-1.5deg)",
          }}
        >
          {ITEMS.map((item, idx) => {
            const p = spring({ frame: Math.max(0, frame - idx * 5), fps, config: SPRINGS.snappy });
            const active = idx === activeIdx;
            const fontFamily =
              item.font === "tamil"
                ? FONTS.tamil
                : item.font === "devanagari"
                  ? FONTS.devanagari
                  : FONTS.display;

            return (
              <div
                key={item.pair}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 20,
                  padding: "20px 28px",
                  borderRadius: 999,
                  background: active
                    ? "linear-gradient(90deg, rgba(251,146,60,0.3) 0%, rgba(167,139,250,0.22) 100%)"
                    : "rgba(18, 22, 36, 0.72)",
                  border: active ? "1.5px solid rgba(251,191,36,0.72)" : "1px solid rgba(255,255,255,0.12)",
                  backdropFilter: "blur(18px)",
                  boxShadow: active
                    ? "0 20px 44px rgba(251,146,60,0.24)"
                    : "0 14px 32px rgba(0,0,0,0.38)",
                  opacity: p,
                  transform: `translateX(${interpolate(p, [0, 1], [120, 0]) + (active ? -18 : 0)}px) scale(${active ? 1.03 : 0.99})`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                  <div
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 99,
                      background: active ? "#fbbf24" : "rgba(255,255,255,0.28)",
                      boxShadow: active ? "0 0 14px #fbbf24" : undefined,
                    }}
                  />
                  <div>
                    <div style={{ fontFamily, fontSize: 27, fontWeight: 600, color: "#fff" }}>
                      {item.pair}
                    </div>
                    <div style={{ fontFamily, fontSize: 16, color: "rgba(248,250,252,0.68)", marginTop: 2 }}>
                      {item.desc}
                    </div>
                  </div>
                </div>
                <span
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 15,
                    fontWeight: 600,
                    padding: "8px 18px",
                    borderRadius: 999,
                    background: active ? "#fbbf24" : "rgba(255,255,255,0.08)",
                    color: active ? "#0f172a" : "rgba(248,250,252,0.8)",
                  }}
                >
                  {item.tag}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <Cursor
        waypoints={[
          { frame: 18, x: 1320, y: 240, click: true },
          { frame: Math.round(duration * 0.45), x: 1300, y: 460, click: true },
          { frame: Math.round(duration * 0.72), x: 1320, y: 690, click: true },
        ]}
      />
    </AbsoluteFill>
  );
};
