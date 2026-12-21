import React from "react";
import { PromoTimeline } from "./components/PromoTimeline";

export type Promo9x16Props = {
  withAudio: boolean;
};

export const Promo9x16: React.FC<Promo9x16Props> = ({ withAudio }) => {
  return <PromoTimeline layout="vertical" withAudio={withAudio} />;
};
