import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { Grain } from "../components/Grain";
import voManifest from "./vo-manifest.json";
import { LaunchScene1Hook } from "./scenes/LaunchScene1Hook";
import { LaunchScene2Reveal } from "./scenes/LaunchScene2Reveal";
import { LaunchScene3Dictation } from "./scenes/LaunchScene3Dictation";
import { LaunchScene4Languages } from "./scenes/LaunchScene4Languages";
import { LaunchScene5Clarity } from "./scenes/LaunchScene5Clarity";
import { LaunchScene6Meeting } from "./scenes/LaunchScene6Meeting";
import { LaunchScene7Notes } from "./scenes/LaunchScene7Notes";
import { LaunchScene8Privacy } from "./scenes/LaunchScene8Privacy";
import { LaunchScene9Outro } from "./scenes/LaunchScene9Outro";

export const LAUNCH_TOTAL_FRAMES = voManifest.totalFrames;

export type VaaniLaunchProps = {
  withAudio?: boolean;
};

const SCENE_MAP = {
  "s1-hook": LaunchScene1Hook,
  "s2-reveal": LaunchScene2Reveal,
  "s3-dictation": LaunchScene3Dictation,
  "s4-languages": LaunchScene4Languages,
  "s5-clarity": LaunchScene5Clarity,
  "s6-meeting": LaunchScene6Meeting,
  "s7-notes": LaunchScene7Notes,
  "s8-privacy": LaunchScene8Privacy,
  "s9-outro": LaunchScene9Outro,
} as const;

/**
 * Full ~61s pre-launch SaaS film for Vaani (`1920x1080`, 30 fps)
 * frame-locked to expressive female neural voiceover (`en-IN-NeerjaExpressiveNeural`),
 * warm ducked upbeat soundtrack, and crisp subtle UI SFX.
 */
export const VaaniLaunch16x9: React.FC<VaaniLaunchProps> = ({ withAudio = true }) => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#05060b" }}>
      {/* Upbeat launch soundtrack ducked gently under the voiceover */}
      {withAudio && (
        <Audio
          src={staticFile("audio/launch/launch-bed.wav")}
          volume={(f) => {
            if (f < 18) return (f / 18) * 0.22;
            if (f > LAUNCH_TOTAL_FRAMES - 48) {
              return Math.max(0, ((LAUNCH_TOTAL_FRAMES - f) / 48) * 0.22);
            }
            return 0.19;
          }}
        />
      )}

      {voManifest.scenes.map((scene, idx) => {
        const Comp = SCENE_MAP[scene.id as keyof typeof SCENE_MAP];
        return (
          <Sequence
            key={scene.id}
            from={scene.startFrame}
            durationInFrames={scene.durationFrames}
            name={scene.id}
          >
            <Comp duration={scene.durationFrames} />

            {/* Expressive female voiceover locked to frame 0 of each scene */}
            {withAudio && (
              <Sequence from={3} layout="none">
                <Audio src={staticFile(scene.file)} volume={1.0} />
              </Sequence>
            )}

            {/* Subtle transition whoosh on scene cuts */}
            {withAudio && idx > 0 && idx < voManifest.scenes.length - 1 && (
              <Sequence from={0} layout="none">
                <Audio src={staticFile("audio/sfx-whoosh.wav")} volume={0.22} />
              </Sequence>
            )}

            {/* Warm tactile keyclick on dictation & Clarity scenes */}
            {withAudio && scene.id === "s3-dictation" && (
              <Sequence from={24} layout="none">
                <Audio src={staticFile("audio/sfx-keyclick.wav")} volume={0.42} />
              </Sequence>
            )}
            {withAudio && scene.id === "s5-clarity" && (
              <Sequence from={Math.round(scene.durationFrames * 0.34)} layout="none">
                <Audio src={staticFile("audio/sfx-tap.wav")} volume={0.42} />
              </Sequence>
            )}

            {/* Resonant horizon chime on closing brand reveal */}
            {withAudio && scene.id === "s9-outro" && (
              <Sequence from={8} layout="none">
                <Audio src={staticFile("audio/sfx-chime.wav")} volume={0.55} />
              </Sequence>
            )}
          </Sequence>
        );
      })}

      {/* Ultra-light static film grain preventing gradient banding */}
      <Grain opacity={0.025} />
    </AbsoluteFill>
  );
};
