import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { GlowHorizon } from "./GlowHorizon";
import { Grain } from "./Grain";
import { LayoutMode } from "./StageFrame";
import { Scene1Hook } from "../scenes/Scene1Hook";
import { Scene2HotkeyOrb } from "../scenes/Scene2HotkeyOrb";
import { Scene3Dictation } from "../scenes/Scene3Dictation";
import { Scene4LanguagesTones } from "../scenes/Scene4LanguagesTones";
import { Scene5SamjhaoMeeting } from "../scenes/Scene5SamjhaoMeeting";
import { Scene6ThemesPrivacy } from "../scenes/Scene6ThemesPrivacy";
import { Scene7Payoff } from "../scenes/Scene7Payoff";
import { Scene8EndCard } from "../scenes/Scene8EndCard";
import { COLORS } from "../theme";

export const TRANSITION_FRAMES = 6;

export const SCENE_DURATIONS = {
  hook: 84,
  hotkey: 102,
  dictation: 150,
  languagesTones: 144,
  samjhaoMeeting: 144,
  themesPrivacy: 108,
  payoff: 54,
  endCard: 84,
} as const;

export const TOTAL_PROMO_FRAMES =
  SCENE_DURATIONS.hook +
  SCENE_DURATIONS.hotkey +
  SCENE_DURATIONS.dictation +
  SCENE_DURATIONS.languagesTones +
  SCENE_DURATIONS.samjhaoMeeting +
  SCENE_DURATIONS.themesPrivacy +
  SCENE_DURATIONS.payoff +
  SCENE_DURATIONS.endCard -
  TRANSITION_FRAMES * 7; // 828 frames = 27.6s @ 30fps

// Precomputed global start frames for exact SFX cue alignment.
const START_S2 = SCENE_DURATIONS.hook - TRANSITION_FRAMES; // 78
const START_S3 = START_S2 + SCENE_DURATIONS.hotkey - TRANSITION_FRAMES; // 174
const START_S4 = START_S3 + SCENE_DURATIONS.dictation - TRANSITION_FRAMES; // 318
const START_S5 = START_S4 + SCENE_DURATIONS.languagesTones - TRANSITION_FRAMES; // 456
const START_S6 = START_S5 + SCENE_DURATIONS.samjhaoMeeting - TRANSITION_FRAMES; // 594
const START_S7 = START_S6 + SCENE_DURATIONS.themesPrivacy - TRANSITION_FRAMES; // 696
const START_S8 = START_S7 + SCENE_DURATIONS.payoff - TRANSITION_FRAMES; // 744

export type PromoTimelineProps = {
  layout: LayoutMode;
  withAudio?: boolean;
};

/**
 * Unified 27.6-second (828 frames @ 30fps) master timeline driving both 9:16 Reels
 * and 16:9 widescreen desktop cuts with continuous background glow, grain, and sound mix.
 */
export const PromoTimeline: React.FC<PromoTimelineProps> = ({ layout, withAudio = true }) => {
  const transition = linearTiming({ durationInFrames: TRANSITION_FRAMES });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.obsidian, overflow: "hidden" }}>
      {/* Continuous Obsidian Signal Crimson / Amber horizon glow across all scenes */}
      <GlowHorizon intensity={1} fadeInFrames={18} />

      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS.hook}>
          <Scene1Hook layout={layout} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={transition} />

        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS.hotkey}>
          <Scene2HotkeyOrb layout={layout} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={transition} />

        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS.dictation}>
          <Scene3Dictation layout={layout} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={transition} />

        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS.languagesTones}>
          <Scene4LanguagesTones layout={layout} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={transition} />

        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS.samjhaoMeeting}>
          <Scene5SamjhaoMeeting layout={layout} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={transition} />

        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS.themesPrivacy}>
          <Scene6ThemesPrivacy layout={layout} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={transition} />

        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS.payoff}>
          <Scene7Payoff layout={layout} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={transition} />

        <TransitionSeries.Sequence durationInFrames={SCENE_DURATIONS.endCard}>
          <Scene8EndCard layout={layout} />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      {/* Continuous subtle 3.6% film grain preventing gradient banding */}
      <Grain opacity={0.036} />

      {withAudio && (
        <>
          {/* Ambient Obsidian synth bed swelling gently and fading out cleanly on End Card */}
          <Audio
            src={staticFile("audio/ambient-bed.wav")}
            volume={(f) =>
              interpolate(
                f,
                [0, 24, 90, TOTAL_PROMO_FRAMES - 66, TOTAL_PROMO_FRAMES],
                [0.2, 0.72, 0.85, 0.78, 0],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
              )
            }
          />

          {/* Subtle kinetic morph / scene transition whooshes (well below music level) */}
          {[36, START_S3, START_S4, START_S5, START_S6, START_S7].map((at) => (
            <Sequence key={`whoosh-${at}`} from={at} durationInFrames={16}>
              <Audio src={staticFile("audio/sfx-whoosh.wav")} volume={0.28} />
            </Sequence>
          ))}

          {/* Tactile keycap presses: Right Alt (Scene 2) & Alt+Q (Scene 5) */}
          {[START_S2 + 28, START_S5 + 20].map((at) => (
            <Sequence key={`key-${at}`} from={at} durationInFrames={10}>
              <Audio src={staticFile("audio/sfx-keyclick.wav")} volume={0.46} />
            </Sequence>
          ))}

          {/* Soft glass taps on cursor clicks (composer focus + tone toggles) */}
          {[START_S3 + 20, START_S4 + 76, START_S4 + 104].map((at) => (
            <Sequence key={`tap-${at}`} from={at} durationInFrames={8}>
              <Audio src={staticFile("audio/sfx-tap.wav")} volume={0.34} />
            </Sequence>
          ))}

          {/* Resolving warm studio chime on Scene 8 End Card */}
          <Sequence from={START_S8 + 2} durationInFrames={54}>
            <Audio src={staticFile("audio/sfx-chime.wav")} volume={0.48} />
          </Sequence>
        </>
      )}
    </AbsoluteFill>
  );
};
