import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { EASE, at, logScale, mix } from "../cinetic/motion";
import { AMBER, BG_DEEP } from "./shared";
import { FONTS } from "../theme";

const KEYS = [
  ["Ctrl", "Win", "Alt", "Space", "Alt", "Fn", "Ctrl"],
  ["Shift", "Z", "X", "C", "V", "B", "N", "M"],
  ["Caps", "A", "S", "D", "F", "G", "H", "J"],
];

const TEXT = "Stop typing.";

/**
 * Act 1 — Hook (0:00–0:05 / 0..300f @ 60fps)
 * Macro dolly across low-light keyboard -> stops on Alt -> fingertip rests ->
 * "Stop typing." fades in letter by letter -> Alt lights up & expands into full-screen warm glow.
 */
export const S1Hook: React.FC = () => {
  const frame = useCurrentFrame();

  // Slow macro dolly stopping on the right-side Alt key around f=190
  const dollyP = at(frame, 0, 210, EASE.smoothInOut);
  const camX = mix(dollyP, 260, -140);
  const camY = mix(dollyP, 60, -18);
  const camZoom = logScale(1.06, 1.48, dollyP);

  // Alt press at 4.15s (f=249) -> expands into full-screen warm glow (249..300)
  const altHit = at(frame, 240, 22, EASE.expoOut);
  const glowExpand = at(frame, 252, 48, EASE.expoIn);
  const fingerIn = at(frame, 175, 42, EASE.expoOut);

  return (
    <AbsoluteFill style={{ background: BG_DEEP, overflow: "hidden", perspective: 1400 }}>
      {/* Soft warm rim vignette */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(65% 55% at 50% 52%, rgba(245,158,11,0.08) 0%, transparent 72%)",
        }}
      />

      {/* Macro 3D keyboard dolly plane */}
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          transformStyle: "preserve-3d",
          transform: `scale(${camZoom.toFixed(4)}) rotateX(48deg) rotateZ(-8deg) translate3d(${camX.toFixed(1)}px, ${camY.toFixed(1)}px, 0)`,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column-reverse",
            gap: 16,
            padding: 36,
            borderRadius: 30,
            background: "#0d0f16",
            border: "1px solid rgba(255,255,255,0.09)",
            boxShadow: "0 60px 140px rgba(0,0,0,0.92), inset 0 1px 0 rgba(255,255,255,0.14)",
          }}
        >
          {KEYS.map((row, ri) => (
            <div key={ri} style={{ display: "flex", gap: 14, justifyContent: "center" }}>
              {row.map((label, ki) => {
                const isTargetAlt = ri === 0 && ki === 4;
                const width = label === "Space" ? 310 : label === "Shift" ? 132 : label.length > 2 ? 104 : 84;
                const blurPx = isTargetAlt ? 0 : ri === 2 ? 3.5 : ri === 1 ? 1.8 : 0.8;

                return (
                  <div
                    key={`${ri}-${ki}`}
                    style={{
                      position: "relative",
                      width,
                      height: 82,
                      borderRadius: 14,
                      background: isTargetAlt
                        ? `linear-gradient(160deg, ${altHit > 0.1 ? "#2a2010" : "#181a24"} 0%, #0d0f15 100%)`
                        : "linear-gradient(160deg, #161822 0%, #0b0d13 100%)",
                      border: isTargetAlt
                        ? `1.5px solid rgba(251,191,36,${mix(altHit, 0.35, 1).toFixed(2)})`
                        : "1px solid rgba(255,255,255,0.1)",
                      boxShadow: isTargetAlt
                        ? `0 ${mix(altHit, 10, 4)}px 0 #07080c, 0 0 ${mix(altHit, 18, 68)}px rgba(245,158,11,${mix(altHit, 0.15, 0.72)})`
                        : "0 10px 0 #07080c, inset 0 1px 0 rgba(255,255,255,0.1)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontFamily: FONTS.display,
                      fontSize: 22,
                      fontWeight: isTargetAlt ? 700 : 500,
                      color: isTargetAlt ? `rgba(254,243,199,${mix(altHit, 0.78, 1)})` : "rgba(255,255,255,0.28)",
                      transform: isTargetAlt ? `translateY(${mix(altHit, 0, 6)}px)` : undefined,
                      filter: blurPx > 0 ? `blur(${blurPx}px)` : undefined,
                    }}
                  >
                    {label}
                    {/* Soft fingertip silhouette glow resting on Alt */}
                    {isTargetAlt && (
                      <div
                        style={{
                          position: "absolute",
                          width: 68,
                          height: 68,
                          borderRadius: "9999px",
                          background: "radial-gradient(circle, rgba(254,215,170,0.45) 0%, rgba(245,158,11,0.18) 55%, transparent 78%)",
                          opacity: fingerIn,
                          transform: `translateY(${mix(fingerIn, 40, -6)}px)`,
                          filter: "blur(6px)",
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </AbsoluteFill>

      {/* Kinetic letter-by-letter "Stop typing." */}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
        <div
          style={{
            display: "flex",
            fontFamily: FONTS.display,
            fontSize: 112,
            fontWeight: 600,
            letterSpacing: "-0.04em",
            color: "#ffffff",
            textShadow: "0 18px 60px rgba(0,0,0,0.9)",
            opacity: 1 - glowExpand * 0.9,
          }}
        >
          {TEXT.split("").map((ch, i) => {
            const p = at(frame, 88 + i * 5, 22, EASE.expoOut);
            return (
              <span
                key={i}
                style={{
                  opacity: p,
                  transform: `translateY(${mix(p, 16, 0)}px)`,
                  whiteSpace: ch === " " ? "pre" : undefined,
                }}
              >
                {ch}
              </span>
            );
          })}
        </div>
      </AbsoluteFill>

      {/* Alt light expanding into full-screen warm glow -> becomes next window */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background: `radial-gradient(circle at 56% 58%, rgba(251,191,36,${(glowExpand * 0.95).toFixed(3)}) 0%, rgba(245,158,11,${(glowExpand * 0.55).toFixed(3)}) 34%, rgba(7,8,13,${(glowExpand * 0.96).toFixed(3)}) 85%)`,
          transform: `scale(${mix(glowExpand, 0.1, 2.2).toFixed(3)})`,
          opacity: glowExpand,
        }}
      />
      <div style={{ position: "absolute", left: 0, top: 0, width: 1, height: 1, background: AMBER, opacity: 0 }} />
    </AbsoluteFill>
  );
};
