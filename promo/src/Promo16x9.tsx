import React from "react";
import { PromoTimeline } from "./components/PromoTimeline";

export type Promo16x9Props = {
  withAudio: boolean;
};

export const Promo16x9: React.FC<Promo16x9Props> = ({ withAudio }) => {
  return <PromoTimeline layout="wide" withAudio={withAudio} />;
};
