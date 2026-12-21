import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { EASE, at, mix } from "../cinetic/motion";
import { AuroraBackdrop, MULTI_FONT, PinkCyanOrb, WordBlurLine } from "./shared";
import { FONTS } from "../theme";

export const A03IntroLight: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const orbIn = at(frame, 0, 22, EASE.expoOut);
  const beat2 = frame >= 66;
  const exit = at(frame, duration - 14, 14, EASE.expoIn);

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AuroraBackdrop light />
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          gap: 28,
          opacity: 1 - exit,
          transform: `scale(${mix(orbIn, 0.9, 1)})`,
        }}
      >
        <div style={{ transform: `scale(${mix(orbIn, 0.45, 1)})` }}>
          <PinkCyanOrb size={210} energy={beat2 ? 0.85 : 0.4} />
        </div>

        {!beat2 ? (
          <WordBlurLine words={["Hi,", "I'm", "Vaani."]} gradientWord="Vaani." color="#0f172a" size={114} startFrame={6} stagger={5} />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
            <WordBlurLine words={["Your", "voice,", "typed", "anywhere."]} gradientWord="anywhere." color="#0f172a" size={88} startFrame={66} stagger={4} />
            <div style={{ fontFamily: MULTI_FONT, fontSize: 34, fontWeight: 600, color: "#64748b", opacity: at(frame, 76, 14) }}>
              वाणी
            </div>
          </div>
        )}
      </AbsoluteFill>
      <div style={{ position: "absolute", opacity: 0, fontFamily: FONTS.display }} />
    </AbsoluteFill>
  );
};
