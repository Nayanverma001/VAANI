import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import {
  U01Hook,
  U02Relief,
  U03Meet,
  U04Setup,
  U05HoldAlt,
  U06Languages,
  U07Polish,
  U08Clarity,
  U09Meeting,
  U10Close,
} from "./UserScenes";

export const USER_LAUNCH_FRAMES = 1485; // 49.50s @ 30fps (synced to real user voiceover + 3.5s closing hold)

export const VaaniUserLaunch: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => (
  <AbsoluteFill style={{ backgroundColor: "#050a1a" }}>
    {withAudio && <Audio src={staticFile("audio/user-launch/user-launch-mix.wav")} volume={1.0} />}
    <Sequence from={0} durationInFrames={108} name="01-hook"><U01Hook duration={108} /></Sequence>
    <Sequence from={108} durationInFrames={48} name="02-relief"><U02Relief duration={48} /></Sequence>
    <Sequence from={156} durationInFrames={78} name="03-meet-vaani"><U03Meet duration={78} /></Sequence>
    <Sequence from={234} durationInFrames={30} name="04-setup"><U04Setup duration={30} /></Sequence>
    <Sequence from={264} durationInFrames={174} name="05-hold-alt"><U05HoldAlt duration={174} /></Sequence>
    <Sequence from={438} durationInFrames={315} name="06-languages"><U06Languages duration={315} /></Sequence>
    <Sequence from={753} durationInFrames={231} name="07-polish"><U07Polish duration={231} /></Sequence>
    <Sequence from={984} durationInFrames={138} name="08-clarity"><U08Clarity duration={138} /></Sequence>
    <Sequence from={1122} durationInFrames={144} name="09-meeting"><U09Meeting duration={144} /></Sequence>
    <Sequence from={1266} durationInFrames={219} name="10-close"><U10Close duration={219} /></Sequence>
  </AbsoluteFill>
);
