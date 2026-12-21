import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { A01Problem } from "./A01Problem";
import { A02Relief } from "./A02Relief";
import { A03IntroLight } from "./A03IntroLight";
import { A04Setup } from "./A04Setup";
import { A05HoldAlt } from "./A05HoldAlt";
import { A06Translate } from "./A06Translate";
import { A07Tone } from "./A07Tone";
import { A08MakeItYours } from "./A08MakeItYours";
import { A09Counter } from "./A09Counter";
import { A10Close } from "./A10Close";

export const AURORA_FRAMES = 1710; // 57.0s @ 30fps (end card tightened to exact 3.0s)

export const VaaniAuroraLaunch: React.FC<{ withAudio?: boolean }> = ({ withAudio = true }) => (
  <AbsoluteFill style={{ backgroundColor: "#050a1a" }}>
    {withAudio && <Audio src={staticFile("audio/aurora-v4/aurora-mix.wav")} volume={1.0} />}
    <Sequence from={0} durationInFrames={150} name="01-problem"><A01Problem duration={150} /></Sequence>
    <Sequence from={150} durationInFrames={120} name="02-relief"><A02Relief duration={120} /></Sequence>
    <Sequence from={270} durationInFrames={150} name="03-intro-light"><A03IntroLight duration={150} /></Sequence>
    <Sequence from={420} durationInFrames={90} name="04-setup"><A04Setup duration={90} /></Sequence>
    <Sequence from={510} durationInFrames={300} name="05-hold-alt"><A05HoldAlt duration={300} /></Sequence>
    <Sequence from={810} durationInFrames={300} name="06-translate"><A06Translate duration={300} /></Sequence>
    <Sequence from={1110} durationInFrames={180} name="07-tone"><A07Tone duration={180} /></Sequence>
    <Sequence from={1290} durationInFrames={180} name="08-make-it-yours"><A08MakeItYours duration={180} /></Sequence>
    <Sequence from={1470} durationInFrames={150} name="09-counter"><A09Counter duration={150} /></Sequence>
    <Sequence from={1620} durationInFrames={90} name="10-close"><A10Close duration={90} /></Sequence>
  </AbsoluteFill>
);
