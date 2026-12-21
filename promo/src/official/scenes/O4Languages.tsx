import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, at, mix, springAt } from "../../cinetic/motion";
import { CinemaSceneShell } from "../../cinetic/CinemaStage";
import { FONTS } from "../../theme";

const LANGS = [
  { name: "Japanese", native: "日本語", sample: "「明日の会議は10時です。」", out: "Tomorrow's meeting is at 10 AM.", color: "#f43f5e", bg: "linear-gradient(145deg, #fff1f2 0%, #ffe4e6 55%, #ffffff 100%)", dark: false },
  { name: "French", native: "Français", sample: "« On lance la version finale demain. »", out: "We launch the final version tomorrow.", color: "#2563eb", bg: "linear-gradient(145deg, #eff6ff 0%, #dbeafe 55%, #ffffff 100%)", dark: false },
  { name: "English", native: "English", sample: "“Clean, natural writing in seconds.”", out: "Auto-formatted. Zero typos.", color: "#059669", bg: "linear-gradient(145deg, #ecfdf5 0%, #d1fae5 55%, #ffffff 100%)", dark: false },
  { name: "Hindi", native: "हिन्दी", sample: "“कल सुबह दस बजे कॉल रखते हैं।”", out: "Let's hop on a call at 10 AM tomorrow.", color: "#fb923c", bg: "linear-gradient(145deg, #1a1026 0%, #3b1d36 55%, #111827 100%)", dark: true },
  { name: "Marathi", native: "मराठी", sample: "“उद्या सकाळी नक्की भेटूया.”", out: "Let's definitely meet tomorrow morning.", color: "#a78bfa", bg: "linear-gradient(145deg, #0f172a 0%, #2e1065 60%, #1e1b4b 100%)", dark: true },
] as const;

const MULTI_FONT = `${FONTS.display}, "Yu Gothic UI", "Meiryo", "Noto Sans Devanagari", sans-serif`;

export const O4Languages: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const seg = duration / LANGS.length;
  const idx = Math.min(LANGS.length - 1, Math.floor(frame / seg));
  const localF = frame - idx * seg;
  const L = LANGS[idx]!;
  const enter = springAt(localF, fps, 0, { mass: 0.78, damping: 20, stiffness: 320 });
  const zoom = mix(at(localF, 0, seg, EASE.smoothInOut), 0.94, 1.05);

  return (
    <CinemaSceneShell duration={duration} enter="whip-left" exit="zoom-in">
      <AbsoluteFill style={{ background: L.bg, overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
        {/* Giant Atlas-style soft background native script watermark */}
        <div
          style={{
            position: "absolute",
            fontFamily: MULTI_FONT,
            fontSize: 380,
            fontWeight: 800,
            letterSpacing: "-0.05em",
            color: L.dark ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.055)",
            transform: `scale(${zoom.toFixed(4)}) translateY(${mix(enter, 36, 0)}px)`,
            whiteSpace: "nowrap",
          }}
        >
          {L.native}
        </div>

        {/* Real Vaani Language Dropdown peeking softly on the right edge */}
        <div
          style={{
            position: "absolute",
            right: -60,
            bottom: -40,
            width: 520,
            borderRadius: 24,
            overflow: "hidden",
            opacity: 0.24,
            transform: "rotateZ(-6deg) perspective(1200px) rotateY(-12deg)",
            boxShadow: "0 24px 70px rgba(0,0,0,0.28)",
          }}
        >
          <Img src={staticFile("captures/studio-language-dropdown.png")} style={{ width: "100%", display: "block" }} />
        </div>

        {/* Main crisp active language beat */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 24,
            zIndex: 10,
            opacity: enter,
            transform: `scale(${mix(enter, 0.88, 1)}) translateY(${mix(enter, 42, 0)}px)`,
          }}
        >
          <div style={{ display: "flex", gap: 12 }}>
            {LANGS.map((item, i) => (
              <span
                key={item.name}
                style={{
                  fontFamily: MULTI_FONT,
                  fontSize: 18,
                  fontWeight: 700,
                  padding: "10px 22px",
                  borderRadius: 999,
                  background: i === idx ? item.color : L.dark ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.07)",
                  color: i === idx ? "#fff" : L.dark ? "rgba(255,255,255,0.72)" : "rgba(15,23,42,0.62)",
                  boxShadow: i === idx ? `0 12px 30px ${item.color}55` : undefined,
                }}
              >
                {item.native}
              </span>
            ))}
          </div>

          <div
            style={{
              fontFamily: MULTI_FONT,
              fontSize: 112,
              fontWeight: 800,
              letterSpacing: "-0.04em",
              color: L.dark ? "#ffffff" : "#0f172a",
              lineHeight: 1.05,
            }}
          >
            {L.name} · <span style={{ color: L.color }}>{L.native}</span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 10,
              padding: "28px 48px",
              borderRadius: 30,
              background: L.dark ? "rgba(255,255,255,0.09)" : "rgba(255,255,255,0.88)",
              border: `1.5px solid ${L.color}55`,
              backdropFilter: "blur(20px)",
              boxShadow: "0 30px 70px rgba(0,0,0,0.14)",
            }}
          >
            <div style={{ fontFamily: MULTI_FONT, fontSize: 38, fontWeight: 600, color: L.dark ? "#ffffff" : "#0f172a" }}>
              {L.sample}
            </div>
            <div style={{ fontFamily: FONTS.display, fontSize: 24, color: L.dark ? "rgba(255,255,255,0.72)" : "rgba(15,23,42,0.62)" }}>
              → {L.out}
            </div>
          </div>

          <div style={{ fontFamily: FONTS.display, fontSize: 20, fontWeight: 700, letterSpacing: "0.14em", color: L.dark ? "rgba(255,255,255,0.6)" : "rgba(15,23,42,0.5)" }}>
            20+ LANGUAGES • SPEAK &amp; TYPE IN NATIVE OR HINGLISH
          </div>
        </div>
      </AbsoluteFill>
    </CinemaSceneShell>
  );
};
