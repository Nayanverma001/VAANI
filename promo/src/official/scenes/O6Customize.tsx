import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, at, mix, springAt } from "../../cinetic/motion";
import { CinemaSceneShell } from "../../cinetic/CinemaStage";
import { HeroOrb3D, type OrbMood } from "../../cinetic/HeroOrb3D";
import { FONTS } from "../../theme";

const SHOTS: Array<{ img: string; label: string; sub: string; mood: OrbMood }> = [
  { img: "captures/user/s03-appearance.jpg", label: "Themes & Wallpapers", sub: "4 palettes • 7 accents • custom image", mood: "pearl" },
  { img: "captures/user/s02-fonts-orbs.jpg", label: "Fonts & 3D Orbs", sub: "Aura Ring • Wireframe Ball • Fog Sphere", mood: "sunset" },
  { img: "captures/user/s06-styles.jpg", label: "Styles & App Rules", sub: "Auto tone per app (WhatsApp, Gmail)", mood: "indigo" },
  { img: "captures/user/s07-studio-f40.jpg", label: "Custom Wallpaper", sub: "Your look — right inside Studio", mood: "sunset" },
  { img: "captures/user/s10-shapewaves.jpg", label: "Shape Waves", sub: "Reactive Vaani geometric backdrop", mood: "pearl" },
  { img: "captures/user/s08-glyph-orb.jpg", label: "Glyph Orb", sub: "Banded ASCII eclipse shader", mood: "indigo" },
  { img: "captures/user/s09-aurora.jpg", label: "Soft Aurora", sub: "Calm flowing northern haze", mood: "meeting" },
];

export const O6Customize: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Rapid high-energy montage cutting every ~28 frames (~0.93s) across ALL real user screenshots!
  const seg = duration / SHOTS.length;
  const idx = Math.min(SHOTS.length - 1, Math.floor(frame / seg));
  const localF = frame - idx * seg;
  const S = SHOTS[idx]!;
  const enter = springAt(localF, fps, 0, { mass: 0.7, damping: 19, stiffness: 360 });
  const zoom = mix(at(localF, 0, seg, EASE.smoothInOut), 0.96, 1.07);

  return (
    <CinemaSceneShell duration={duration} enter="whip-left" exit="zoom-in">
      <AbsoluteFill style={{ background: "#070914", overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
        {/* Full-bleed live real screenshot zooming kinetically */}
        <Img
          src={staticFile(S.img)}
          style={{
            position: "absolute",
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: `scale(${zoom.toFixed(4)})`,
            opacity: mix(enter, 0.4, 1),
          }}
        />
        {/* Subtle bottom scrim for crisp floating glass label */}
        <AbsoluteFill
          style={{
            background: "linear-gradient(180deg, rgba(6,7,15,0.22) 0%, rgba(6,7,15,0.08) 52%, rgba(6,7,15,0.82) 100%)",
          }}
        />

        {/* Floating corner 3D orb reacting to active theme */}
        <div style={{ position: "absolute", right: 54, bottom: 38, opacity: 0.92 }}>
          <HeroOrb3D size={160} mood={S.mood} energy={1.35} spinOffset={idx * 0.9} />
        </div>

        {/* Sleek liquid-glass lower-third badge */}
        <div
          style={{
            position: "absolute",
            left: 72,
            bottom: 58,
            padding: "20px 34px",
            borderRadius: 24,
            background: "rgba(9,11,22,0.78)",
            border: "1.5px solid rgba(255,255,255,0.26)",
            backdropFilter: "blur(20px)",
            boxShadow: "0 24px 60px rgba(0,0,0,0.48)",
            opacity: enter,
            transform: `translateY(${mix(enter, 28, 0)}px)`,
          }}
        >
          <div style={{ fontFamily: FONTS.display, fontSize: 13, fontWeight: 700, letterSpacing: "0.14em", color: "#fde68a", marginBottom: 4 }}>
            CUSTOMIZE EVERYTHING • {idx + 1} / {SHOTS.length}
          </div>
          <div style={{ fontFamily: FONTS.display, fontSize: 44, fontWeight: 800, color: "#fff", letterSpacing: "-0.03em", lineHeight: 1.05 }}>
            {S.label}
          </div>
          <div style={{ fontFamily: FONTS.display, fontSize: 20, color: "rgba(255,255,255,0.78)", marginTop: 4 }}>
            {S.sub}
          </div>
        </div>
      </AbsoluteFill>
    </CinemaSceneShell>
  );
};
