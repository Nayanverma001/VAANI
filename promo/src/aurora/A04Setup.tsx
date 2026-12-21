import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { EASE, at, mix } from "../cinetic/motion";
import { AuroraBackdrop, WordBlurLine } from "./shared";

export const A04Setup: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const exit = at(frame, duration - 12, 12, EASE.expoIn);

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AuroraBackdrop waveRise={1} />
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          opacity: 1 - exit,
          transform: `scale(${mix(exit, 1, 1.06).toFixed(3)})`,
        }}
      >
        <WordBlurLine words={["Let", "me", "show", "you."]} gradientWord="you." size={108} startFrame={4} stagger={5} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
