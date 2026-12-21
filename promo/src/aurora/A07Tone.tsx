import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { EASE, at, mix } from "../cinetic/motion";
import { AuroraBackdrop, GlassCard, WordBlurLine } from "./shared";
import { FONTS } from "../theme";

const CARDS = [
  { app: "WhatsApp", logo: "logos/whatsapp.svg", tone: "Casual", text: "“Hey, Friday call thoda late karein?”", fx: -280, fy: 0, ry: 22, d: 6 },
  { app: "Gmail", logo: "logos/gmail.svg", tone: "Formal", text: "“Could we kindly reschedule Friday's call?”", fx: 0, fy: 200, ry: 0, d: 18 },
  { app: "VS Code", logo: "logos/visual-studio-code.svg", tone: "Clean", text: "// Move Friday sync +1h", fx: 280, fy: 0, ry: -22, d: 30 },
] as const;

export const A07Tone: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const exit = at(frame, duration - 14, 14, EASE.expoIn);
  const pulse = at(frame, 88, 22, EASE.smoothInOut);

  return (
    <AbsoluteFill style={{ overflow: "hidden", perspective: 1600 }}>
      <AuroraBackdrop waveRise={1} hue="violet" />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 44, opacity: 1 - exit }}>
        <WordBlurLine words={["Same", "voice.", "Right", "tone."]} gradientWord="tone." size={82} startFrame={2} stagger={4} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 28, width: "100%", maxWidth: 1600, padding: "0 80px" }}>
          {CARDS.map((c, i) => {
            const p = at(frame, c.d, 22, EASE.expoOut);
            const focusScale = i === 1 ? mix(pulse, 1, 1.04) : mix(pulse, 1, 0.97);
            const sweepP = at(frame, c.d + 16, 26, EASE.smoothInOut);
            return (
              <GlassCard
                key={c.app}
                style={{
                  padding: "30px 30px",
                  minHeight: 230,
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  opacity: p,
                  transform: `translate3d(${mix(p, c.fx, 0)}px, ${mix(p, c.fy, 0)}px, 0) rotateY(${mix(p, c.ry, i === 0 ? 8 : i === 2 ? -8 : 0).toFixed(1)}deg) scale(${focusScale.toFixed(3)})`,
                  filter: p < 0.96 ? `blur(${mix(p, 8, 0).toFixed(1)}px)` : undefined,
                }}
              >
                {/* Rim-light sweep across glass */}
                {frame >= c.d + 16 && frame <= c.d + 42 && (
                  <div
                    style={{
                      position: "absolute",
                      top: "-30%",
                      bottom: "-30%",
                      left: `${mix(sweepP, -40, 130)}%`,
                      width: "26%",
                      transform: "skewX(-20deg)",
                      background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.28), transparent)",
                      filter: "blur(8px)",
                      pointerEvents: "none",
                    }}
                  />
                )}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <Img src={staticFile(c.logo)} style={{ width: 24, height: 24 }} />
                    <span style={{ fontFamily: FONTS.display, fontSize: 18, fontWeight: 600, color: "#fff" }}>{c.app}</span>
                  </div>
                  <span style={{ fontFamily: FONTS.display, fontSize: 13, fontWeight: 700, padding: "5px 12px", borderRadius: 99, background: "rgba(45,212,191,0.2)", color: "#99f6e4" }}>
                    {c.tone}
                  </span>
                </div>
                <div style={{ fontFamily: FONTS.display, fontSize: 27, color: "#fff", lineHeight: 1.4 }}>{c.text}</div>
              </GlassCard>
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
