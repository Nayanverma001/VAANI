import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { EASE, at, mix } from "../cinetic/motion";
import { AuroraBackdrop, GRAD_TEXT, MULTI_FONT, PinkCyanOrb, WordBlurLine } from "./shared";
import { FONTS } from "../theme";

const GLYPHS = ["अ", "日", "É", "ந"] as const;

export const A09Counter: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const count = Math.round(at(frame, 18, 92, EASE.expoOut) * 20);
  const beat2 = frame >= 68;
  const exit = at(frame, duration - 14, 14, EASE.expoIn);

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AuroraBackdrop waveRise={1} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 26, opacity: 1 - exit }}>
        <div style={{ position: "relative", width: 420, height: 280, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <PinkCyanOrb size={160} energy={0.95} />
          {GLYPHS.map((g, i) => {
            const ang = (frame / 28) + (i * Math.PI) / 2;
            const ox = Math.cos(ang) * 190;
            const oy = Math.sin(ang) * 90;
            return (
              <div
                key={g}
                style={{
                  position: "absolute",
                  width: 68,
                  height: 68,
                  borderRadius: "9999px",
                  background: "rgba(255,255,255,0.12)",
                  border: "1.5px solid rgba(45,212,191,0.55)",
                  backdropFilter: "blur(12px)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: MULTI_FONT,
                  fontSize: 32,
                  fontWeight: 700,
                  color: "#fff",
                  transform: `translate3d(${ox.toFixed(1)}px, ${oy.toFixed(1)}px, 0) scale(${mix(Math.sin(ang), 0.85, 1.12).toFixed(3)})`,
                }}
              >
                {g}
              </div>
            );
          })}
        </div>

        {!beat2 ? (
          <WordBlurLine words={["Stop", "typing."]} size={96} startFrame={2} stagger={5} />
        ) : (
          <WordBlurLine words={["Start", "speaking."]} gradientWord="speaking." size={96} startFrame={68} stagger={5} />
        )}

        <div style={{ fontFamily: FONTS.display, fontSize: 42, fontWeight: 700, color: "#fff" }}>
          <span style={GRAD_TEXT}>{count}</span> languages
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
