import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { EASE, at, mix } from "../cinetic/motion";
import { AMBER, AmberPulseOrb, BG_DEEP } from "./shared";
import { VaaniMark } from "../components/VaaniOrb";
import { FONTS } from "../theme";

/**
 * Act 7 — Close (0:54–1:00 / 360f @ 60fps)
 * Everything pulls away -> blinking amber cursor on pure black ->
 * Orb breathes once -> morphs into VaaniMark -> calm end card.
 */
export const S7Close: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();

  const cursorOnly = frame < 110;
  const orbIn = at(frame, 96, 44, EASE.expoOut);
  const morphToLogo = at(frame, 168, 40, EASE.smoothInOut);
  const endIn = at(frame, 188, 46, EASE.expoOut);
  const fadeOut = 1 - at(frame, duration - 28, 28, EASE.smoothInOut);

  return (
    <AbsoluteFill
      style={{
        background: BG_DEEP,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        opacity: fadeOut,
      }}
    >
      {/* Pure blinking amber cursor */}
      {cursorOnly && (
        <div
          style={{
            width: 5,
            height: 68,
            borderRadius: 99,
            background: frame % 34 < 18 ? AMBER : "transparent",
            boxShadow: frame % 34 < 18 ? "0 0 26px rgba(245,158,11,0.85)" : undefined,
          }}
        />
      )}

      {/* Orb breathes once, then becomes the Vaani logo */}
      <div
        style={{
          position: "absolute",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 26,
        }}
      >
        <div style={{ position: "relative", width: 150, height: 150, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ opacity: orbIn * (1 - morphToLogo), transform: `scale(${mix(morphToLogo, 1, 0.45)})` }}>
            <AmberPulseOrb size={150} energy={0.9} />
          </div>
          <div
            style={{
              position: "absolute",
              padding: 18,
              borderRadius: 28,
              background: "rgba(255,255,255,0.06)",
              border: "1.5px solid rgba(251,191,36,0.45)",
              boxShadow: "0 0 48px rgba(245,158,11,0.2)",
              opacity: morphToLogo,
              transform: `scale(${mix(morphToLogo, 0.65, 1)})`,
            }}
          >
            <VaaniMark size={64} framed={false} />
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 14,
            opacity: endIn,
            transform: `translateY(${mix(endIn, 22, 0)}px)`,
          }}
        >
          <div
            style={{
              fontFamily: `${FONTS.display}, "Noto Sans Devanagari", sans-serif`,
              fontSize: 82,
              fontWeight: 700,
              letterSpacing: "-0.04em",
              color: "#ffffff",
            }}
          >
            Vaani <span style={{ color: AMBER, fontWeight: 500 }}>· वाणी</span>
          </div>
          <div style={{ fontFamily: FONTS.display, fontSize: 28, color: "rgba(255,255,255,0.74)", fontWeight: 400 }}>
            Speak any language. Type any language.
          </div>
          <div
            style={{
              marginTop: 12,
              fontFamily: FONTS.display,
              fontSize: 20,
              fontWeight: 600,
              color: "rgba(254,243,199,0.88)",
              padding: "11px 28px",
              borderRadius: 999,
              border: "1px solid rgba(251,191,36,0.42)",
              background: "rgba(245,158,11,0.1)",
            }}
          >
            github.com/Nayanverma001/VAANI
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
