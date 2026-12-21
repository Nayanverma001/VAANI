import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { EASE, at, mix } from "../cinetic/motion";
import { AuroraBackdrop, GlassCard, WordBlurLine } from "./shared";
import { FONTS } from "../theme";

const WINS = [
  { name: "WhatsApp", logo: "logos/whatsapp.svg", x: -520, y: -210, z: -180, rx: 14, ry: -18, r: -7 },
  { name: "Gmail", logo: "logos/gmail.svg", x: 520, y: -190, z: -120, rx: -10, ry: 22, r: 6 },
  { name: "Docs", logo: "logos/gemini.svg", x: -490, y: 220, z: -80, rx: 18, ry: 12, r: 5 },
  { name: "VS Code", logo: "logos/visual-studio-code.svg", x: 500, y: 210, z: -150, rx: -14, ry: -16, r: -6 },
] as const;

export const A01Problem: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const exit = at(frame, duration - 20, 20, EASE.expoIn);
  const rise = at(frame, duration - 28, 28, EASE.smoothInOut);

  return (
    <AbsoluteFill style={{ overflow: "hidden", perspective: 1600 }}>
      <AuroraBackdrop waveRise={rise * 0.45} />

      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", transformStyle: "preserve-3d" }}>
        {WINS.map((w, i) => {
          const driftX = Math.sin(frame / 28 + i * 1.4) * 28;
          const driftY = Math.cos(frame / 24 + i * 1.1) * 22;
          return (
            <GlassCard
              key={w.name}
              style={{
                position: "absolute",
                width: 340,
                padding: "26px 30px",
                filter: `blur(${mix(exit, 3.2, 16).toFixed(1)}px)`,
                opacity: mix(exit, 0.58, 0),
                transform: `translate3d(${(w.x + driftX).toFixed(1)}px, ${(w.y + driftY).toFixed(1)}px, ${w.z}px) rotateX(${w.rx + Math.sin(frame / 40 + i) * 6}deg) rotateY(${w.ry + Math.cos(frame / 36 + i) * 6}deg) rotateZ(${w.r}deg)`,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
                <Img src={staticFile(w.logo)} style={{ width: 26, height: 26 }} />
                <span style={{ fontFamily: FONTS.display, fontSize: 19, fontWeight: 600, color: "#fff" }}>{w.name}</span>
              </div>
              <div style={{ height: 10, width: "86%", borderRadius: 99, background: "rgba(255,255,255,0.16)", marginBottom: 10 }} />
              <div style={{ height: 10, width: "62%", borderRadius: 99, background: "rgba(255,255,255,0.1)" }} />
            </GlassCard>
          );
        })}

        <div style={{ opacity: 1 - exit, zIndex: 20 }}>
          <WordBlurLine words={["Typing", "is", "slow."]} size={118} startFrame={10} stagger={8} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
