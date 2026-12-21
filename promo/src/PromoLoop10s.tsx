import React from "react";
import { AbsoluteFill } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { GlowHorizon } from "./components/GlowHorizon";
import { Grain } from "./components/Grain";
import { TRANSITION_FRAMES } from "./components/PromoTimeline";
import { Scene1Hook } from "./scenes/Scene1Hook";
import { Scene3Dictation } from "./scenes/Scene3Dictation";
import { Scene5SamjhaoMeeting } from "./scenes/Scene5SamjhaoMeeting";
import { Scene8EndCard } from "./scenes/Scene8EndCard";
import { COLORS } from "./theme";

/**
 * Crisp 10-second (300 frames @ 30fps) silent README highlight loop.
 */
export const PromoLoop10s: React.FC = () => {
  const transition = linearTiming({ durationInFrames: TRANSITION_FRAMES });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.obsidian, overflow: "hidden" }}>
      <GlowHorizon intensity={1} fadeInFrames={12} />

      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={76}>
          <Scene1Hook layout="wide" />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={transition} />

        <TransitionSeries.Sequence durationInFrames={112}>
          <Scene3Dictation layout="wide" />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={transition} />

        <TransitionSeries.Sequence durationInFrames={74}>
          <Scene5SamjhaoMeeting layout="wide" />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={transition} />

        <TransitionSeries.Sequence durationInFrames={56}>
          <Scene8EndCard layout="wide" />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      <Grain opacity={0.036} />
    </AbsoluteFill>
  );
};
