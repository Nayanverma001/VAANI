import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, at, mix, springAt } from "../motion";
import { CinemaSceneShell, OversizedCursor } from "../CinemaStage";
import { FONTS } from "../../theme";

const CARDS = [
  { pair: "हिन्दी → English", sample: "“कल सुबह मिलते हैं” → Let's meet tomorrow.", badge: "Casual", color: "#fb923c", font: "devanagari" },
  { pair: "தமிழ் → Hinglish", sample: "“நாளை பேசலாம்” → Kal call pe baat karte hain.", badge: "Roman", color: "#38bdf8", font: "tamil" },
  { pair: "मराठी → Formal", sample: "“अहवाल पाठवा” → Please share the report.", badge: "Formal", color: "#a78bfa", font: "devanagari" },
  { pair: "বাংলা → Clean", sample: "Natural tone without stiff translation.", badge: "Polished", color: "#f472b6", font: "devanagari" },
  { pair: "తెలుగు → Native", sample: "Crisp native script or English output.", badge: "Native", color: "#34d399", font: "display" },
] as const;

export const C4Languages: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const activeIdx = Math.min(
    CARDS.length - 1,
    Math.floor(at(frame, 10, duration - 28, EASE.linear) * CARDS.length)
  );
  const camP = at(frame, 0, duration, EASE.smoothInOut);

  return (
    <CinemaSceneShell duration={duration} enter="whip-left" exit="zoom-in">
      <AbsoluteFill
        style={{
          background: "linear-gradient(170deg, #050a1a 0%, #0b193f 56%, #132559 100%)",
          overflow: "hidden",
          perspective: 1800,
        }}
      >
        {/* Warm vibrant ambient sunset bloom on right */}
        <div
          style={{
            position: "absolute",
            right: "-10%",
            bottom: "-15%",
            width: 1200,
            height: 820,
            borderRadius: "9999px",
            background: "radial-gradient(circle, rgba(251,146,60,0.44) 0%, rgba(244,114,182,0.28) 42%, transparent 72%)",
            filter: "blur(64px)",
            transform: `translateY(${mix(camP, 40, -50)}px)`,
          }}
        />

        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "grid",
            gridTemplateColumns: "0.82fr 1.18fr",
            alignItems: "center",
            padding: "0 110px",
            gap: 48,
          }}
        >
          {/* Left kinetic headline */}
          <div style={{ transform: `translateY(${mix(at(frame, 0, 18), 44, 0)}px)` }}>
            <div style={{ fontFamily: FONTS.display, fontSize: 18, fontWeight: 700, letterSpacing: "0.14em", color: "#fbbf24", marginBottom: 18 }}>
              ONE-TAP SWITCHING
            </div>
            <div style={{ fontFamily: FONTS.display, fontSize: 84, fontWeight: 700, lineHeight: 1.02, letterSpacing: "-0.045em", color: "#ffffff" }}>
              22+ languages.
              <br />
              <span style={{ color: "#fbbf24" }}>Any script.</span>
              <br />
              <span style={{ color: "#7dd3fc" }}>Any tone.</span>
            </div>
          </div>

          {/* Right 3D tilted cascading card fan */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 18,
              transformStyle: "preserve-3d",
              transform: `rotateY(${mix(camP, -20, -8).toFixed(1)}deg) rotateX(6deg) translateY(${mix(camP, 20, -24).toFixed(1)}px)`,
            }}
          >
            {CARDS.map((item, idx) => {
              const p = springAt(frame, fps, idx * 4);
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
                    padding: "24px 32px",
                    borderRadius: 999,
                    background: active
                      ? `linear-gradient(95deg, ${item.color}44 0%, rgba(255,255,255,0.16) 100%)`
                      : "rgba(255,255,255,0.08)",
                    border: active ? `2px solid ${item.color}` : "1px solid rgba(255,255,255,0.14)",
                    backdropFilter: "blur(20px)",
                    boxShadow: active ? `0 24px 64px ${item.color}45` : "0 18px 40px rgba(0,0,0,0.3)",
                    opacity: p,
                    transform: `translate3d(${mix(p, 260, active ? -34 : 0)}px, 0, ${active ? 60 : 0}px) scale(${active ? 1.05 : 0.97})`,
                  }}
                >
                  <div>
                    <div style={{ fontFamily, fontSize: 30, fontWeight: 700, color: "#ffffff" }}>
                      {item.pair}
                    </div>
                    <div style={{ fontFamily, fontSize: 17, color: "rgba(255,255,255,0.74)", marginTop: 3 }}>
                      {item.sample}
                    </div>
                  </div>
                  <span
                    style={{
                      fontFamily: FONTS.display,
                      fontSize: 16,
                      fontWeight: 700,
                      padding: "10px 22px",
                      borderRadius: 999,
                      background: active ? item.color : "rgba(255,255,255,0.14)",
                      color: active ? "#0f172a" : "#ffffff",
                    }}
                  >
                    {item.badge}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <OversizedCursor
          waypoints={[
            { frame: 4, x: 1650, y: 1220 },
            { frame: 22, x: 1320, y: 245, click: true },
            { frame: Math.round(duration * 0.46), x: 1290, y: 505, click: true },
            { frame: Math.round(duration * 0.72), x: 1310, y: 765, click: true },
            { frame: duration - 10, x: 2050, y: 720 },
          ]}
        />
      </AbsoluteFill>
    </CinemaSceneShell>
  );
};
