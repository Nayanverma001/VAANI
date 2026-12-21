import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { EASE, at, mix } from "../cinetic/motion";
import { AuroraBackdrop, GlassCard, WordBlurLine } from "./shared";
import { FONTS } from "../theme";

export const A08MakeItYours: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const seg = duration / 4; // 45f (1.5s) per beat — zero static hold!
  const part = Math.min(3, Math.floor(frame / seg));
  const lf = frame - part * seg;
  const enter = at(lf, 0, 14, EASE.expoOut);
  const isLight = part === 3 && lf > 20;

  return (
    <AbsoluteFill style={{ overflow: "hidden", perspective: 1600 }}>
      <AuroraBackdrop waveRise={1} hue={part === 1 ? "violet" : part === 2 ? "teal" : "amber"} light={isLight} />

      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 34 }}>
        <WordBlurLine
          words={["Your", "words.", "Your", "voice.", "Your", "look."]}
          gradientWord="look."
          color={isLight ? "#0f172a" : "#fff"}
          size={68}
          startFrame={2}
          stagger={4}
        />

        {part === 0 && (
          /* Dictionary: real learned entry */
          <GlassCard
            style={{
              width: 820,
              padding: "32px 42px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              transform: `rotateY(${mix(enter, 18, 0).toFixed(1)}deg) scale(${mix(enter, 0.92, 1).toFixed(3)})`,
            }}
          >
            <div style={{ fontFamily: FONTS.display, fontSize: 34, color: "#fff" }}>
              <span style={{ color: "rgba(255,255,255,0.4)", textDecoration: "line-through" }}>Vani</span> → <span style={{ color: "#22d3ee", fontWeight: 700 }}>Vaani</span>
            </div>
            <span style={{ padding: "10px 22px", borderRadius: 99, background: "rgba(45,212,191,0.22)", border: "1px solid rgba(45,212,191,0.6)", fontFamily: FONTS.display, fontSize: 18, fontWeight: 700, color: "#99f6e4" }}>
              ✓ Learned
            </span>
          </GlassCard>
        )}

        {part === 1 && (
          /* Voice waveform morph */
          <GlassCard
            style={{
              width: 820,
              padding: "34px 40px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              height: 120,
              transform: `rotateY(${mix(enter, -18, 0).toFixed(1)}deg) scale(${mix(enter, 0.92, 1).toFixed(3)})`,
            }}
          >
            {Array.from({ length: 28 }).map((_, i) => (
              <span key={i} style={{ width: 7, height: 14 + Math.abs(Math.sin(lf / 4 + i * 0.5)) * 56, borderRadius: 99, background: i % 2 ? "#f472b6" : "#22d3ee" }} />
            ))}
          </GlassCard>
        )}

        {part === 2 && (
          /* Verified live feature (replaces unverified meeting claim!): Local Auto-Correct */
          <GlassCard
            style={{
              width: 880,
              padding: "30px 40px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              transform: `rotateY(${mix(enter, 18, 0).toFixed(1)}deg) scale(${mix(enter, 0.92, 1).toFixed(3)})`,
            }}
          >
            <div style={{ fontFamily: FONTS.display, fontSize: 30, color: "#fff" }}>
              <span style={{ color: "rgba(255,255,255,0.42)", textDecoration: "line-through" }}>bock</span> → <span style={{ color: "#22d3ee", fontWeight: 700 }}>block</span>
              <span style={{ margin: "0 18px", color: "rgba(255,255,255,0.28)" }}>|</span>
              <span style={{ color: "rgba(255,255,255,0.42)", textDecoration: "line-through" }}>thankyou</span> → <span style={{ color: "#f472b6", fontWeight: 700 }}>thank you</span>
            </div>
            <span style={{ fontFamily: FONTS.display, fontSize: 15, fontWeight: 700, color: "#99f6e4" }}>AUTO-FIX</span>
          </GlassCard>
        )}

        {part === 3 && (
          /* Dark -> Light flip across real Vaani captures */
          <div
            style={{
              width: 900,
              borderRadius: 24,
              overflow: "hidden",
              border: "1.5px solid rgba(255,255,255,0.24)",
              boxShadow: "0 36px 90px rgba(0,0,0,0.45)",
              transform: `rotateY(${mix(enter, -16, 0).toFixed(1)}deg) scale(${mix(at(lf, 0, seg, EASE.smoothInOut), 0.94, 1.05).toFixed(3)})`,
            }}
          >
            <Img src={staticFile(isLight ? "captures/studio-daylight.png" : "captures/user/s11-lightfall.jpg")} style={{ width: "100%", display: "block" }} />
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
