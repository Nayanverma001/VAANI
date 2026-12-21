import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, at, mix, springAt } from "../../cinetic/motion";
import { CinemaSceneShell } from "../../cinetic/CinemaStage";
import { FONTS } from "../../theme";

const BEATS = [
  { img: "captures/user/s05-clarity.jpg", badge: "Ctrl + Shift + E · Clarity", title: "Instant Plain Meaning.", sub: "Hinglish • Hindi • Plain • Simple" },
  { img: "captures/user/s01-routing.jpg", badge: "Zero Hotkeys · 100% Local RAM", title: "Live Auto-Correct & Routing.", sub: "Smart Default • Sarvam • Groq • Offline Whisper" },
  { img: "captures/user/s04-privacy.jpg", badge: "Encrypted OS Keychain", title: "Private By Design.", sub: "Auto-paste • Zero audio saved • No word limits" },
] as const;

export const O8More: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const seg = duration / BEATS.length;
  const idx = Math.min(BEATS.length - 1, Math.floor(frame / seg));
  const localF = frame - idx * seg;
  const B = BEATS[idx]!;
  const p = springAt(localF, fps, 0, { mass: 0.72, damping: 20, stiffness: 340 });
  const zoom = mix(at(localF, 0, seg, EASE.smoothInOut), 0.96, 1.07);

  return (
    <CinemaSceneShell duration={duration} enter="whip-left" exit="inverse-zoom">
      <AbsoluteFill style={{ background: "#070914", overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
        {/* Full-bleed real Vaani screenshot macro zoom */}
        <Img
          src={staticFile(B.img)}
          style={{
            position: "absolute",
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: `scale(${zoom.toFixed(4)})`,
            opacity: mix(p, 0.35, 1),
          }}
        />
        <AbsoluteFill
          style={{
            background: "linear-gradient(180deg, rgba(6,7,15,0.22) 0%, rgba(6,7,15,0.08) 50%, rgba(6,7,15,0.86) 100%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 72,
            bottom: 58,
            padding: "24px 38px",
            borderRadius: 26,
            background: "rgba(9,11,22,0.82)",
            border: "1.5px solid rgba(56,189,248,0.45)",
            backdropFilter: "blur(22px)",
            boxShadow: "0 28px 70px rgba(0,0,0,0.52)",
            opacity: p,
            transform: `translateY(${mix(p, 30, 0)}px)`,
          }}
        >
          <div style={{ fontFamily: FONTS.display, fontSize: 14, fontWeight: 700, letterSpacing: "0.14em", color: "#7dd3fc", marginBottom: 6 }}>
            {B.badge.toUpperCase()}
          </div>
          <div style={{ fontFamily: FONTS.display, fontSize: 48, fontWeight: 800, color: "#fff", letterSpacing: "-0.03em", lineHeight: 1.05 }}>
            {B.title}
          </div>
          <div style={{ fontFamily: FONTS.display, fontSize: 22, color: "rgba(255,255,255,0.8)", marginTop: 6 }}>
            {B.sub}
          </div>
        </div>
      </AbsoluteFill>
    </CinemaSceneShell>
  );
};
