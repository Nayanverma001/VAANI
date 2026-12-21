import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { EASE, at, mix } from "../cinetic/motion";
import { AuroraBackdrop, MULTI_FONT, PinkCyanOrb } from "./shared";
import { VaaniMark } from "../components/VaaniOrb";
import { FONTS } from "../theme";

export const A10Close: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const morph = at(frame, 14, 22, EASE.smoothInOut);
  const endIn = at(frame, 24, 22, EASE.expoOut);
  const fadeOut = 1 - at(frame, duration - 12, 12, EASE.smoothInOut);

  return (
    <AbsoluteFill style={{ overflow: "hidden", opacity: fadeOut }}>
      <AuroraBackdrop waveRise={1} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 22 }}>
        <div style={{ position: "relative", width: 150, height: 150, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ opacity: 1 - morph, transform: `scale(${mix(morph, 1, 0.5)})` }}>
            <PinkCyanOrb size={150} energy={0.65} />
          </div>
          <div
            style={{
              position: "absolute",
              padding: 18,
              borderRadius: 28,
              background: "rgba(255,255,255,0.1)",
              border: "1.5px solid rgba(45,212,191,0.55)",
              opacity: morph,
              transform: `scale(${mix(morph, 0.65, 1)})`,
            }}
          >
            <VaaniMark size={64} framed={false} />
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, opacity: endIn, transform: `translateY(${mix(endIn, 20, 0)}px)` }}>
          <div style={{ fontFamily: MULTI_FONT, fontSize: 92, fontWeight: 800, color: "#fff", letterSpacing: "-0.04em", lineHeight: 1 }}>
            Vaani
          </div>
          <div style={{ fontFamily: MULTI_FONT, fontSize: 32, fontWeight: 600, color: "rgba(255,255,255,0.72)" }}>
            वाणी
          </div>
          <div style={{ fontFamily: FONTS.display, fontSize: 30, color: "rgba(255,255,255,0.88)", marginTop: 12 }}>
            Speak any language. Type any language.
          </div>
          <div
            style={{
              marginTop: 16,
              padding: "16px 40px",
              borderRadius: 999,
              background: "linear-gradient(100deg, #f472b6 0%, #c084fc 48%, #22d3ee 100%)",
              color: "#050a1a",
              fontFamily: FONTS.display,
              fontSize: 24,
              fontWeight: 800,
              boxShadow: "0 20px 56px rgba(34,211,238,0.35)",
            }}
          >
            Download for Windows
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
