import React from "react";
import { Composition } from "remotion";
import { Promo16x9 } from "./Promo16x9";
import { Promo9x16 } from "./Promo9x16";
import { PromoLoop10s } from "./PromoLoop10s";
import { LAUNCH_TOTAL_FRAMES, VaaniLaunch16x9 } from "./launch/VaaniLaunch16x9";
import { TOTAL_PROMO_FRAMES } from "./components/PromoTimeline";
import { ensurePromoFonts } from "./fonts";
import { Phase1StyleTest } from "./scenes/Phase1StyleTest";
import { VIDEO_16X9, VIDEO_9X16 } from "./theme";

void ensurePromoFonts();

export const RemotionRoot: React.FC = () => {
  return (
    <>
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
