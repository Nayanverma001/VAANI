import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, at, mix, springAt } from "../motion";
import { CinemaSceneShell } from "../CinemaStage";
import { HeroOrb3D } from "../HeroOrb3D";
import { FONTS } from "../../theme";

const SHOTS = [
  { file: "captures/studio-dark-lightfall.png", xSide: -1, ySide: -1, phase: 0 },
  { file: "captures/studio-daylight.png", xSide: 1, ySide: -1, phase: 1.6 },
  { file: "captures/studio-ocean-fog.png", xSide: -1, ySide: 1, phase: 3.1 },
  { file: "captures/studio-paper-wireframe.png", xSide: 1, ySide: 1, phase: 4.7 },
] as const;

export const C8Constellation: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const third = Math.round(duration / 3);
  const idx = frame < third ? 0 : frame < third * 2 ? 1 : 2;
  const copy = [
    { head: "No word limits.", sub: "Bring your own free Sarvam, Groq, or Gemini keys.", col: "#c4b5fd" },
    { head: "Zero audio saved.", sub: "Encrypted locally inside Windows Credential Manager.", col: "#7dd3fc" },
    { head: "Online & Offline.", sub: "Switch to local Whisper & Ollama anytime — zero APIs.", col: "#fde68a" },
  ] as const;

  const drift = at(frame, 0, duration, EASE.smoothInOut);
  const badgeIn = springAt(frame, fps, 2);

  return (
    <CinemaSceneShell duration={duration} enter="inverse-zoom" exit="inverse-zoom">
      <AbsoluteFill
        style={{
          background: "linear-gradient(170deg, #050a1a 0%, #0b193f 56%, #132559 100%)",
          overflow: "hidden",
        }}
      >
        {/* Background radial glow + 3D HeroOrb softly framing behind headline */}
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
          <div style={{ transform: "translateY(-10px)", opacity: 0.48 }}>
            <HeroOrb3D size={640} mood="indigo" energy={1.15} spinOffset={2.2} />
          </div>
        </AbsoluteFill>

        {/* Four-quadrant parallax gallery of REAL Vaani themes — zero overlap, crisp 3D float */}
        <AbsoluteFill
          style={{
            alignItems: "center",
            justifyContent: "center",
            perspective: 1800,
            pointerEvents: "none",
          }}
        >
          {SHOTS.map((shot) => {
            const floatA = drift * Math.PI * 1.4 + shot.phase;
            const ox = shot.xSide * 635 + Math.cos(floatA) * 38;
            const oy = shot.ySide * 305 + Math.sin(floatA) * 26;
            const ry = -shot.xSide * 15 + Math.sin(floatA) * 4;
            const rx = shot.ySide * 6 + Math.cos(floatA) * 2;
            const s = mix(badgeIn, 0.72, 0.94);

            return (
              <div
                key={shot.file}
                style={{
                  position: "absolute",
                  width: 480,
                  borderRadius: 20,
                  overflow: "hidden",
                  border: "1.5px solid rgba(255,255,255,0.34)",
                  boxShadow: "0 28px 70px rgba(0,0,0,0.62)",
                  opacity: 0.92 * badgeIn,
                  transform: `translate3d(${ox.toFixed(1)}px, ${oy.toFixed(1)}px, -60px) rotateY(${ry.toFixed(1)}deg) rotateX(${rx.toFixed(1)}deg) scale(${s.toFixed(3)})`,
                }}
              >
                <Img src={staticFile(shot.file)} style={{ width: "100%", display: "block" }} />
              </div>
            );
          })}
        </AbsoluteFill>

        {/* Foreground layer (separate stacking context!): NEVER occluded by orbiting shots */}
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", zIndex: 30 }}>
          <div
            style={{
              padding: "46px 72px",
              borderRadius: 36,
              background: "rgba(9, 11, 26, 0.88)",
              border: `1.5px solid ${copy[idx]!.col}88`,
              backdropFilter: "blur(28px)",
              boxShadow: `0 40px 100px rgba(0,0,0,0.72), 0 0 60px ${copy[idx]!.col}28`,
              textAlign: "center",
              transform: `scale(${mix(badgeIn, 0.88, 1)})`,
            }}
          >
            <div style={{ fontFamily: FONTS.display, fontSize: 15, fontWeight: 700, letterSpacing: "0.14em", color: copy[idx]!.col, marginBottom: 12 }}>
              PRIVATE BY DESIGN • 4 THEMES • 3 ORBS
            </div>
            <div style={{ fontFamily: FONTS.display, fontSize: 88, fontWeight: 700, letterSpacing: "-0.045em", color: "#fff", lineHeight: 1.04 }}>
              {copy[idx]!.head}
            </div>
            <div style={{ fontFamily: FONTS.display, fontSize: 25, color: "rgba(255,255,255,0.86)", marginTop: 14, maxWidth: 690 }}>
              {copy[idx]!.sub}
            </div>
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    </CinemaSceneShell>
  );
};
