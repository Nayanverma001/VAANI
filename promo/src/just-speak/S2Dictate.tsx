import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { EASE, at, logScale, mix } from "../cinetic/motion";
import { AMBER, AmberPulseOrb, BG_DEEP, FilmCaption, LightSweep, RimCard } from "./shared";
import { FONTS } from "../theme";

const FULL_TEXT = "Please let the client know we will send the proposal by Friday.";

/**
 * Act 2 — Feature 1: Press. Speak. Done. (0:05–0:16 / 660f @ 60fps)
 * Clean layered Gmail composer over blurred Lightfall backdrop ->
 * Orb rises reacting to Hinglish voice -> collapses into cursor -> types smoothly in waves ->
 * Text lifts off and slides left into Act 3.
 */
export const S2Dictate: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();

  const winIn = at(frame, 0, 32, EASE.expoOut);
  const orbRise = at(frame, 55, 36, EASE.expoOut);
  const releaseAt = 325;
  const orbCollapse = at(frame, releaseAt, 26, EASE.expoIn);
  const typedP = at(frame, releaseAt + 20, 145, EASE.smoothInOut);
  const typedCount = Math.round(typedP * FULL_TEXT.length);

  // Shared-element exit: typed text lifts & slides left (last 48f)
  const exitP = at(frame, duration - 48, 48, EASE.power4In);
  const camZoom = logScale(0.96, 1.05, at(frame, 0, duration, EASE.smoothInOut));

  const isListening = frame >= 60 && frame < releaseAt;
  const voiceEnergy = isListening
    ? 0.55 + Math.abs(Math.sin(frame / 9)) * 0.65 + Math.abs(Math.cos(frame / 17)) * 0.35
    : 0.15;

  return (
    <AbsoluteFill style={{ background: BG_DEEP, overflow: "hidden", perspective: 1600 }}>
      {/* Soft depth-blurred real Vaani backdrop layer */}
      <Img
        src={staticFile("captures/user/s11-lightfall.jpg")}
        style={{
          position: "absolute",
          width: "110%",
          height: "110%",
          left: "-5%",
          top: "-5%",
          objectFit: "cover",
          opacity: 0.22,
          filter: "blur(22px)",
          transform: `scale(${camZoom.toFixed(4)})`,
        }}
      />
      <AbsoluteFill
        style={{
          background: "radial-gradient(60% 55% at 50% 55%, rgba(245,158,11,0.12) 0%, rgba(7,8,13,0.88) 76%)",
        }}
      />

      {/* Glowing warm entry dissolve from Hook's Alt flash */}
      {frame < 36 && (
        <AbsoluteFill
          style={{
            background: "radial-gradient(circle, rgba(251,191,36,0.55) 0%, transparent 72%)",
            opacity: 1 - at(frame, 0, 36, EASE.expoOut),
            pointerEvents: "none",
          }}
        />
      )}

      {/* Layered Gmail Composer Window */}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <RimCard
          active={isListening}
          style={{
            width: 1180,
            borderRadius: 28,
            padding: "36px 46px 48px",
            opacity: winIn * (1 - exitP * 0.85),
            transform: `scale(${mix(winIn, 0.9, 1) * camZoom}) translate3d(${mix(exitP, 0, -280)}px, ${mix(winIn, 34, 0)}px, 0) rotateY(${mix(exitP, 0, -8)}deg)`,
          }}
        >
          <LightSweep start={14} dur={60} opacity={0.18} />
          {/* Top app bar with real Gmail logo */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 22, borderBottom: "1px solid rgba(255,255,255,0.09)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <Img src={staticFile("logos/gmail.svg")} style={{ width: 26, height: 26 }} />
              <span style={{ fontFamily: FONTS.display, fontSize: 19, fontWeight: 600, color: "#fff" }}>
                New Message
              </span>
            </div>
            <span style={{ fontFamily: FONTS.display, fontSize: 15, color: isListening ? AMBER : "rgba(255,255,255,0.48)", fontWeight: 600 }}>
              {isListening ? "● Listening — Right Alt" : typedCount > 0 ? "Typed" : "Ready"}
            </span>
          </div>

          <div style={{ paddingTop: 18, paddingBottom: 18, borderBottom: "1px solid rgba(255,255,255,0.06)", fontFamily: FONTS.display, fontSize: 17, color: "rgba(255,255,255,0.52)" }}>
            To: <span style={{ color: "rgba(255,255,255,0.88)" }}>client@studio.com</span>
          </div>
          <div style={{ paddingTop: 14, paddingBottom: 24, fontFamily: FONTS.display, fontSize: 17, color: "rgba(255,255,255,0.52)" }}>
            Subject: <span style={{ color: "rgba(255,255,255,0.88)" }}>Proposal Update</span>
          </div>

          {/* Typed wave area (lifts gently left on exit) */}
          <div
            style={{
              minHeight: 168,
              padding: "20px 0",
              fontFamily: FONTS.display,
              fontSize: 38,
              fontWeight: 500,
              lineHeight: 1.42,
              letterSpacing: "-0.02em",
              color: "#ffffff",
              transform: `translate3d(${mix(exitP, 0, -240)}px, ${mix(exitP, 0, -40)}px, 0)`,
            }}
          >
            {FULL_TEXT.slice(0, typedCount)}
            <span
              style={{
                display: "inline-block",
                width: 3,
                height: 36,
                background: frame % 36 < 20 || typedCount > 0 ? AMBER : "transparent",
                marginLeft: 5,
                verticalAlign: "middle",
                boxShadow: "0 0 12px rgba(245,158,11,0.8)",
              }}
            />
          </div>

          {/* Subtle spoken caption */}
          {isListening && (
            <div style={{ fontFamily: FONTS.display, fontSize: 20, color: "rgba(254,243,199,0.72)", fontStyle: "italic" }}>
              “Client ko bol do ki proposal Friday tak bhej denge.”
            </div>
          )}
        </RimCard>
      </AbsoluteFill>

      {/* Vaani orb rising from bottom -> collapses straight into the blinking cursor */}
      {orbRise > 0.01 && orbCollapse < 0.99 && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            bottom: mix(orbCollapse, mix(orbRise, -140, 120), 470),
            transform: `translateX(-50%) scale(${mix(orbCollapse, 1, 0.08).toFixed(3)})`,
            opacity: orbRise * (1 - orbCollapse),
            pointerEvents: "none",
          }}
        >
          <AmberPulseOrb size={180} energy={voiceEnergy} />
        </div>
      )}

      <FilmCaption
        text="Hold a hotkey. Speak naturally. It types."
        opacity={at(frame, 36, 30) * (1 - exitP)}
        y={mix(at(frame, 36, 30), 16, 0)}
      />
    </AbsoluteFill>
  );
};
