import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import voManifest from "./vo-manifest.json";
import { C1Hook } from "./scenes/C1Hook";
import { C2Reveal } from "./scenes/C2Reveal";
import { C3Dictation } from "./scenes/C3Dictation";
import { C4Languages } from "./scenes/C4Languages";
import { C5Clarity } from "./scenes/C5Clarity";
import { C6Meeting } from "./scenes/C6Meeting";
import { C7Notes } from "./scenes/C7Notes";
import { C8Constellation } from "./scenes/C8Constellation";
import { C9Outro } from "./scenes/C9Outro";

export const CINETIC_TOTAL_FRAMES = voManifest.totalFrames;

const SCENE_MAP = {
  "c1-hook": C1Hook,
  "c2-reveal": C2Reveal,
  "c3-dictation": C3Dictation,
  "c4-languages": C4Languages,
  "c5-clarity": C5Clarity,
  "c6-meeting": C6Meeting,
  "c7-notes": C7Notes,
  "c8-constellation": C8Constellation,
  "c9-outro": C9Outro,
} as const;

/**
 * Cinema-grade 3D motion-maxed pre-launch film for Vaani (`1920x1080`, 30 fps)
 * built with Three.js GLSL iridescent orb, `cinetic` velocity-matched seams,
 * real full-color app marks, real Vaani theme captures orbiting in 3D,
 * and ONE spotless 48kHz stereo PCM master audio mix (Aria voiceover + sidechain-ducked
 * 120 BPM Mixkit soundtrack + dry studio SFX — zero static, zero stuttering!).
 */
export const VaaniCinetic16x9: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#06070f" }}>
      {withAudio && <Audio src={staticFile("audio/launch-v2/master-mix.wav")} volume={1.0} />}

      {voManifest.scenes.map((scene, idx) => {
        const Comp = SCENE_MAP[scene.id as keyof typeof SCENE_MAP];
        const isLast = idx === voManifest.scenes.length - 1;
        // Overlap non-last scenes by 14 frames underneath the incoming scene so transitions never flash dark edges
        const overlap = isLast ? 0 : 14;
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
