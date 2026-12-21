import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { EASE, at, mix } from "../cinetic/motion";
import { AmberPulseOrb, BG_DEEP, FilmCaption, LightSweep } from "./shared";

const SHOTS = [
  { img: "captures/user/s11-lightfall.jpg", orb: "#f59e0b" },
  { img: "captures/studio-daylight.png", orb: "#3b82f6" },
  { img: "captures/user/s10-shapewaves.jpg", orb: "#e5e7eb" },
  { img: "captures/user/s08-glyph-orb.jpg", orb: "#38bdf8" },
  { img: "captures/user/s09-aurora.jpg", orb: "#a78bfa" },
] as const;

/**
 * Act 6 — Make it beautiful (0:48–0:54 / 360f @ 60fps)
 * App toggles dark -> light, then backdrop crossfades across 3 shader styles.
 * Orb recolors on every switch with soft light sweep.
 */
export const S6Beautiful: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const seg = duration / SHOTS.length; // 72f each
  const idx = Math.min(SHOTS.length - 1, Math.floor(frame / seg));
  const lf = frame - idx * seg;
  const cur = SHOTS[idx]!;
  const prev = SHOTS[Math.max(0, idx - 1)]!;
  const fade = at(lf, 0, 22, EASE.smoothInOut);
  const zoom = mix(at(frame, 0, duration, EASE.smoothInOut), 0.94, 1.04);

  return (
    <AbsoluteFill style={{ background: BG_DEEP, overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
      {/* Layered animated desktop window frame */}
      <div
        style={{
          position: "relative",
          width: 1520,
          height: 855,
          borderRadius: 28,
          overflow: "hidden",
          border: "1.5px solid rgba(255,255,255,0.18)",
          boxShadow: "0 48px 120px rgba(0,0,0,0.75)",
          transform: `scale(${zoom.toFixed(4)})`,
        }}
      >
        <Img src={staticFile(prev.img)} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover" }} />
        <Img src={staticFile(cur.img)} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", opacity: fade }} />
        <LightSweep start={idx * seg} dur={40} opacity={0.28} />
      </div>

      {/* Live recoloring orb badge floating softly on right edge */}
      <div style={{ position: "absolute", right: 110, bottom: 92 }}>
        <AmberPulseOrb size={130} energy={0.75} hueShift={cur.orb} />
      </div>

      <FilmCaption text="Customise everything." opacity={at(frame, 14, 24)} />
    </AbsoluteFill>
  );
};
