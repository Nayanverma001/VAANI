import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FONTS, SPRINGS } from "../../theme";
import { LaunchBackdrop } from "../LaunchBackdrop";

const CAPTURES = [
  { file: "captures/studio-dark-lightfall.png", x: 110, y: 120, w: 430, rot: -5, label: "Dark • Lightfall" },
  { file: "captures/studio-daylight.png", x: 1380, y: 120, w: 430, rot: 5, label: "Daylight Pearl" },
  { file: "captures/studio-ocean-fog.png", x: 90, y: 650, w: 420, rot: 4, label: "Ocean • Fog" },
  { file: "captures/studio-paper-wireframe.png", x: 1410, y: 650, w: 420, rot: -4, label: "Paper • Wireframe" },
] as const;

export const LaunchScene8Privacy: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const third = Math.round(duration / 3);
  const activeStep = frame < third ? 0 : frame < third * 2 ? 1 : 2;
  const headlines = [
    { line: "No word limits.", accent: "#a78bfa" },
    { line: "Zero audio saved.", accent: "#38bdf8" },
    { line: "Online & Offline.", accent: "#fbbf24" },
  ] as const;
  const sublines = [
    "Bring your own free Sarvam, Groq, or Gemini API keys",
    "Encrypted inside Windows Credential Manager — never leaves your PC",
    "Or run 100% local with Whisper & Ollama — zero API keys needed",
  ] as const;

  const badgeIn = spring({ frame: Math.max(0, frame - 2), fps, config: SPRINGS.bouncy });

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <LaunchBackdrop variant="indigo-dusk" />

      {/* Orbiting REAL Vaani desktop theme screenshots */}
      {CAPTURES.map((cap, idx) => {
        const p = spring({ frame: Math.max(0, frame - idx * 6), fps, config: SPRINGS.smooth });
        const floatY = Math.sin(frame * 0.04 + idx * 1.5) * 12;
        return (
          <div
            key={cap.file}
            style={{
              position: "absolute",
              left: cap.x,
              top: cap.y + floatY,
              width: cap.w,
              borderRadius: 18,
              overflow: "hidden",
              border: "1px solid rgba(255,255,255,0.22)",
              boxShadow: "0 28px 64px rgba(0,0,0,0.58)",
              opacity: interpolate(p, [0, 1], [0, 0.92]),
              transform: `scale(${interpolate(p, [0, 1], [0.82, 1])}) rotate(${cap.rot}deg)`,
            }}
          >
            <Img src={staticFile(cap.file)} style={{ width: "100%", display: "block" }} />
          </div>
        );
      })}

      {/* Center hero proof badge + dynamic flipping claims */}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 24,
            padding: "46px 68px",
            borderRadius: 36,
            background: "rgba(12, 14, 30, 0.78)",
            border: "1px solid rgba(167,139,250,0.45)",
            backdropFilter: "blur(24px)",
            boxShadow: "0 36px 90px rgba(0,0,0,0.68), 0 0 80px rgba(99,102,241,0.34)",
            transform: `scale(${interpolate(badgeIn, [0, 1], [0.9, 1])})`,
          }}
        >
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 15,
              fontWeight: 700,
              letterSpacing: "0.14em",
              color: headlines[activeStep]!.accent,
            }}
          >
            PRIVATE BY DESIGN • 4 THEMES • 3 ORBS
          </div>
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 84,
              fontWeight: 700,
              letterSpacing: "-0.04em",
              color: "#ffffff",
              textAlign: "center",
            }}
          >
            {headlines[activeStep]!.line}
          </div>
          <div
            style={{
              fontFamily: FONTS.display,
              fontSize: 25,
              color: "rgba(248,250,252,0.78)",
              textAlign: "center",
              maxWidth: 720,
            }}
          >
            {sublines[activeStep]}
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
