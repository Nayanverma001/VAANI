import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import voManifest from "./vo-manifest.json";
import { O1Hook } from "./scenes/O1Hook";
import { O2Reveal } from "./scenes/O2Reveal";
import { O3AutoType } from "./scenes/O3AutoType";
import { O4Languages } from "./scenes/O4Languages";
import { O5Dictionary } from "./scenes/O5Dictionary";
import { O6Customize } from "./scenes/O6Customize";
import { O7Meeting } from "./scenes/O7Meeting";
import { O8More } from "./scenes/O8More";
import { O9Outro } from "./scenes/O9Outro";

export const OFFICIAL_TOTAL_FRAMES = voManifest.totalFrames;

const SCENE_MAP = {
  "o1-hook": O1Hook,
  "o2-reveal": O2Reveal,
  "o3-autotype": O3AutoType,
  "o4-langs": O4Languages,
  "o5-dict": O5Dictionary,
  "o6-custom": O6Customize,
  "o7-meeting": O7Meeting,
  "o8-more": O8More,
  "o9-outro": O9Outro,
} as const;

export const VaaniOfficial16x9: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#06070f" }}>
      {withAudio && <Audio src={staticFile("audio/official-v3/official-mix.wav")} volume={1.0} />}
      {voManifest.scenes.map((scene, idx) => {
        const Comp = SCENE_MAP[scene.id as keyof typeof SCENE_MAP];
        const isLast = idx === voManifest.scenes.length - 1;
        const overlap = isLast ? 0 : 12;
        return (
          <Sequence
            key={scene.id}
            from={scene.startFrame}
            durationInFrames={scene.durationFrames + overlap}
            name={scene.id}
          >
            <Comp duration={scene.durationFrames + overlap} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
