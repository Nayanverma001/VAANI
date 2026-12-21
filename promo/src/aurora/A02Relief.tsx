import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { EASE, at, mix } from "../cinetic/motion";
import { AuroraBackdrop, WordBlurLine } from "./shared";

export const A02Relief: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const rise = at(frame, 0, 32, EASE.expoOut);
  const exit = at(frame, duration - 14, 14, EASE.expoIn);

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AuroraBackdrop waveRise={mix(rise, 0.45, 1.0)} />
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          opacity: 1 - exit,
          transform: `scale(${mix(exit, 1, 1.08).toFixed(3)})`,
        }}
      >
        <WordBlurLine
          words={["We", "made", "it", "effortless."]}
          gradientWord="effortless."
          size={112}
          startFrame={8}
          stagger={6}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
