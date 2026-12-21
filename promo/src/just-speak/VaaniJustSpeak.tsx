import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { S1Hook } from "./S1Hook";
import { S2Dictate } from "./S2Dictate";
import { S3Translate } from "./S3Translate";
import { S4Tone } from "./S4Tone";
import { S5MakeItYours } from "./S5MakeItYours";
import { S6Beautiful } from "./S6Beautiful";
import { S7Close } from "./S7Close";

export const JUST_SPEAK_FPS = 60;
export const JUST_SPEAK_FRAMES = 3600; // exact 60.0s @ 60 fps

/**
 * Vaani — "Just speak." (60-second official launch film)
 * 1920x1080, 60 fps, dark obsidian UI, single warm amber accent (#f59e0b),
 * slow dolly moves, soft rim lighting, light sweeps, shared-element transitions,
 * quiet pulse bed + low warm Alt tones + opening real key clicks + calm voice.
 */
export const VaaniJustSpeak: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#07080d" }}>
      {withAudio && <Audio src={staticFile("audio/just-speak/master.wav")} volume={1.0} />}

      {/* 1. Hook (0:00–0:05) */}
      <Sequence from={0} durationInFrames={300} name="hook">
        <S1Hook />
      </Sequence>

      {/* 2. Press. Speak. Done. (0:05–0:16) */}
      <Sequence from={300} durationInFrames={660} name="dictate">
        <S2Dictate duration={660} />
      </Sequence>

      {/* 3. Instant translation (0:16–0:28) */}
      <Sequence from={960} durationInFrames={720} name="translate">
        <S3Translate duration={720} />
      </Sequence>

      {/* 4. Tone that fits (0:28–0:36) */}
      <Sequence from={1680} durationInFrames={480} name="tone">
        <S4Tone duration={480} />
      </Sequence>

      {/* 5. Make it yours (0:36–0:48) */}
      <Sequence from={2160} durationInFrames={720} name="make-it-yours">
        <S5MakeItYours duration={720} />
      </Sequence>

      {/* 6. Make it beautiful (0:48–0:54) */}
      <Sequence from={2880} durationInFrames={360} name="beautiful">
        <S6Beautiful duration={360} />
      </Sequence>

      {/* 7. Close (0:54–1:00) */}
      <Sequence from={3240} durationInFrames={360} name="close">
        <S7Close duration={360} />
      </Sequence>
    </AbsoluteFill>
  );
};
