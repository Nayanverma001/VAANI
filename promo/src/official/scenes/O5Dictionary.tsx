import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, at, logScale, mix, springAt } from "../../cinetic/motion";
import { CinemaSceneShell, OversizedCursor } from "../../cinetic/CinemaStage";
import { FONTS } from "../../theme";

const TERMS = [
  { word: "Vaani", note: "Product name" },
  { word: "ShiroWave", note: "Logo emblem" },
  { word: "Sarvam AI", note: "Speech engine" },
  { word: "Hinglish", note: "Mixed script" },
] as const;

export const O5Dictionary: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const camP = at(frame, 0, duration, EASE.smoothInOut);
  const zoom = logScale(0.95, 1.07, camP);
  const addAt = Math.round(duration * 0.34);
  const cardIn = springAt(frame, fps, 4);

  return (
    <CinemaSceneShell duration={duration} enter="zoom-in" exit="whip-left">
      <AbsoluteFill
        style={{
          background: "linear-gradient(150deg, #0b1020 0%, #172038 58%, #0f172a 100%)",
          overflow: "hidden",
          perspective: 1800,
        }}
      >
        <div style={{ position: "absolute", left: "10%", top: "-16%", width: 980, height: 640, borderRadius: "9999px", background: "radial-gradient(circle, rgba(52,211,153,0.28) 0%, transparent 72%)", filter: "blur(64px)" }} />

        <div style={{ position: "absolute", top: 48, left: 0, right: 0, textAlign: "center", fontFamily: FONTS.display, fontSize: 56, fontWeight: 700, color: "#fff", letterSpacing: "-0.035em" }}>
          Your words. <span style={{ color: "#34d399" }}>Custom Dictionary.</span>
        </div>

        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingTop: 40, flexDirection: "row", gap: 44 }}>
          {/* Left: REAL Vaani Dictionary screenshot in crisp 3D macro perspective */}
          <div
            style={{
              width: 820,
              borderRadius: 24,
              overflow: "hidden",
              border: "1.5px solid rgba(255,255,255,0.24)",
              boxShadow: "0 42px 100px rgba(0,0,0,0.58)",
              opacity: cardIn,
              transform: `scale(${zoom.toFixed(4)}) rotateY(10deg) rotateX(3deg)`,
            }}
          >
            <Img src={staticFile("captures/dictionary.png")} style={{ width: "100%", display: "block" }} />
          </div>

          {/* Right: Live animated word additions */}
          <div style={{ width: 520, display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ fontFamily: FONTS.display, fontSize: 15, fontWeight: 700, letterSpacing: "0.14em", color: "#34d399", marginBottom: 4 }}>
              ADD ONCE • SPELLED RIGHT EVERY TIME
            </div>
            {TERMS.map((t, i) => {
              const p = springAt(frame, fps, addAt - 14 + i * 11);
              return (
                <div
                  key={t.word}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "20px 26px",
                    borderRadius: 20,
                    background: "rgba(255,255,255,0.08)",
                    border: "1.5px solid rgba(52,211,153,0.45)",
                    backdropFilter: "blur(18px)",
                    boxShadow: "0 20px 44px rgba(0,0,0,0.3)",
                    opacity: p,
                    transform: `translate3d(${mix(p, 80, 0)}px, 0, 0) scale(${mix(p, 0.92, 1)})`,
                  }}
                >
                  <div>
                    <div style={{ fontFamily: FONTS.display, fontSize: 28, fontWeight: 700, color: "#fff" }}>{t.word}</div>
                    <div style={{ fontFamily: FONTS.display, fontSize: 15, color: "rgba(255,255,255,0.62)" }}>{t.note}</div>
                  </div>
                  <span style={{ fontFamily: FONTS.display, fontSize: 14, fontWeight: 700, padding: "6px 14px", borderRadius: 99, background: "rgba(52,211,153,0.22)", color: "#a7f3d0" }}>
                    ✓ Saved
                  </span>
                </div>
              );
            })}
          </div>
        </AbsoluteFill>

        <OversizedCursor
          waypoints={[
            { frame: 4, x: 400, y: 1200 },
            { frame: addAt, x: 640, y: 520, click: true },
            { frame: duration - 12, x: 1420, y: 1220 },
          ]}
        />
      </AbsoluteFill>
    </CinemaSceneShell>
  );
};
