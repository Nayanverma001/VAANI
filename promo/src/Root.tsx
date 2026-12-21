import React from "react";
import { Composition } from "remotion";
import { Promo16x9 } from "./Promo16x9";
import { Promo9x16 } from "./Promo9x16";
import { PromoLoop10s } from "./PromoLoop10s";
import { LAUNCH_TOTAL_FRAMES, VaaniLaunch16x9 } from "./launch/VaaniLaunch16x9";
import { CINETIC_TOTAL_FRAMES, VaaniCinetic16x9 } from "./cinetic/VaaniCinetic16x9";
import { OFFICIAL_TOTAL_FRAMES, VaaniOfficial16x9 } from "./official/VaaniOfficial16x9";
import { JUST_SPEAK_FPS, JUST_SPEAK_FRAMES, VaaniJustSpeak } from "./just-speak/VaaniJustSpeak";
import { AURORA_FRAMES, VaaniAuroraLaunch } from "./aurora/VaaniAuroraLaunch";
import { USER_LAUNCH_FRAMES, VaaniUserLaunch } from "./user-launch/VaaniUserLaunch";
import { TOTAL_PROMO_FRAMES } from "./components/PromoTimeline";
import { ensurePromoFonts } from "./fonts";
import { Phase1StyleTest } from "./scenes/Phase1StyleTest";
import { VIDEO_16X9, VIDEO_9X16 } from "./theme";

void ensurePromoFonts();

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="VaaniUserLaunch"
        component={VaaniUserLaunch}
        durationInFrames={USER_LAUNCH_FRAMES}
        fps={VIDEO_16X9.fps}
        width={VIDEO_16X9.width}
        height={VIDEO_16X9.height}
        defaultProps={{
          withAudio: true,
        }}
      />
      <Composition
        id="VaaniAuroraLaunch"
        component={VaaniAuroraLaunch}
        durationInFrames={AURORA_FRAMES}
        fps={VIDEO_16X9.fps}
        width={VIDEO_16X9.width}
        height={VIDEO_16X9.height}
        defaultProps={{
          withAudio: true,
        }}
      />
      <Composition
        id="VaaniJustSpeak"
        component={VaaniJustSpeak}
        durationInFrames={JUST_SPEAK_FRAMES}
        fps={JUST_SPEAK_FPS}
        width={VIDEO_16X9.width}
        height={VIDEO_16X9.height}
        defaultProps={{
          withAudio: true,
        }}
      />
      <Composition
        id="VaaniOfficial16x9"
        component={VaaniOfficial16x9}
        durationInFrames={OFFICIAL_TOTAL_FRAMES}
        fps={VIDEO_16X9.fps}
        width={VIDEO_16X9.width}
        height={VIDEO_16X9.height}
        defaultProps={{
          withAudio: true,
        }}
      />
      <Composition
        id="VaaniCinetic16x9"
        component={VaaniCinetic16x9}
        durationInFrames={CINETIC_TOTAL_FRAMES}
        fps={VIDEO_16X9.fps}
        width={VIDEO_16X9.width}
        height={VIDEO_16X9.height}
        defaultProps={{
          withAudio: true,
        }}
      />
      <Composition
        id="VaaniLaunch16x9"
        component={VaaniLaunch16x9}
        durationInFrames={LAUNCH_TOTAL_FRAMES}
        fps={VIDEO_16X9.fps}
        width={VIDEO_16X9.width}
        height={VIDEO_16X9.height}
        defaultProps={{
          withAudio: true,
        }}
      />
      <Composition
        id="Promo9x16"
        component={Promo9x16}
        durationInFrames={TOTAL_PROMO_FRAMES}
        fps={VIDEO_9X16.fps}
        width={VIDEO_9X16.width}
        height={VIDEO_9X16.height}
        defaultProps={{
          withAudio: true,
        }}
      />
      <Composition
        id="Promo16x9"
        component={Promo16x9}
        durationInFrames={TOTAL_PROMO_FRAMES}
        fps={VIDEO_16X9.fps}
        width={VIDEO_16X9.width}
        height={VIDEO_16X9.height}
        defaultProps={{
          withAudio: true,
        }}
      />
      <Composition
        id="PromoLoop10s"
        component={PromoLoop10s}
        durationInFrames={300}
        fps={VIDEO_16X9.fps}
        width={VIDEO_16X9.width}
        height={VIDEO_16X9.height}
      />
      <Composition
        id="Phase1StyleTest"
        component={Phase1StyleTest}
        durationInFrames={150}
        fps={VIDEO_9X16.fps}
        width={VIDEO_9X16.width}
        height={VIDEO_9X16.height}
        defaultProps={{
          linesA: ["You think", "in Hindi."],
          linesB: ["You write", "in English."],
        }}
      />
    </>
  );
};
