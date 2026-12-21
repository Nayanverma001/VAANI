import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, at, logScale, mix, springAt } from "../../cinetic/motion";
import { CinemaSceneShell, OversizedCursor } from "../../cinetic/CinemaStage";
import { HeroOrb3D } from "../../cinetic/HeroOrb3D";
import { KeyCap } from "../../components/KeyCap";
import { FONTS } from "../../theme";

const TYPED = "Ship the updated launch build tonight — slide deck is already finalized.";
const APPS = [
  { src: "logos/slack.svg", name: "Slack" },
  { src: "logos/gmail.svg", name: "Gmail" },
  { src: "logos/visual-studio-code.svg", name: "VS Code" },
  { src: "logos/whatsapp.svg", name: "WhatsApp" },
] as const;

export const O3AutoType: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const holdAt = 16;
  const releaseAt = Math.round(duration * 0.48);
  const typedCount = Math.round(at(frame, releaseAt, Math.max(24, duration - releaseAt - 18), EASE.linear) * TYPED.length);
  const listening = frame >= holdAt && frame < releaseAt;
  const camP = at(frame, 0, duration, EASE.smoothInOut);
  const camZoom = logScale(0.95, 1.09, camP);
  const camRy = mix(camP, -6, 5);
  const pillIn = springAt(frame, fps, 6);

  return (
    <CinemaSceneShell duration={duration} enter="whip-left" exit="whip-left">
      <AbsoluteFill
        style={{
          background: "linear-gradient(155deg, #fff7ed 0%, #eff6ff 50%, #f5f3ff 100%)",
          overflow: "hidden",
          perspective: 1800,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: "-8%",
            bottom: "-16%",
            width: 1380,
            height: 680,
            borderRadius: "9999px",
            background: "radial-gradient(circle, rgba(251,146,60,0.48) 0%, rgba(244,63,94,0.28) 40%, rgba(59,130,246,0.16) 68%, transparent 82%)",
            filter: "blur(58px)",
          }}
        />

        {/* Giant subtle Atlas watermark typography behind glass */}
        <div
          style={{
            position: "absolute",
            top: 44,
            left: 0,
            right: 0,
            textAlign: "center",
            fontFamily: FONTS.display,
            fontSize: 168,
            fontWeight: 800,
            letterSpacing: "-0.06em",
            color: "rgba(15,23,42,0.06)",
            userSelect: "none",
          }}
        >
          Auto-Type
        </div>

        <AbsoluteFill
          style={{
            alignItems: "center",
            justifyContent: "center",
            transformStyle: "preserve-3d",
            transform: `scale(${camZoom.toFixed(4)}) rotateY(${camRy.toFixed(2)}deg) rotateX(3deg)`,
          }}
        >
          <div
            style={{
              width: 1420,
              borderRadius: 36,
              padding: "36px 46px",
              background: "rgba(15, 23, 42, 0.93)",
              border: "1.5px solid rgba(255,255,255,0.22)",
              boxShadow: "0 48px 110px rgba(15,23,42,0.42)",
              display: "flex",
              flexDirection: "column",
              gap: 26,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", gap: 12 }}>
                {APPS.map((a, i) => (
                  <div
                    key={a.name}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "9px 18px",
                      borderRadius: 999,
                      background: i === 0 ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.06)",
                      border: i === 0 ? "1px solid rgba(251,191,36,0.72)" : "1px solid rgba(255,255,255,0.1)",
                    }}
                  >
                    <Img src={staticFile(a.src)} style={{ width: 22, height: 22, objectFit: "contain" }} />
                    <span style={{ fontFamily: FONTS.display, fontSize: 16, color: "#fff", fontWeight: 500 }}>{a.name}</span>
                  </div>
                ))}
              </div>
              <span
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 15,
                  fontWeight: 700,
                  padding: "8px 18px",
                  borderRadius: 999,
                  background: listening ? "rgba(244,63,94,0.25)" : "rgba(52,211,153,0.22)",
                  color: listening ? "#fecdd3" : "#a7f3d0",
                }}
              >
                {listening ? "● LISTENING LIVE" : frame >= releaseAt ? "✓ AUTO-TYPED" : "READY"}
              </span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "330px 1fr", gap: 38, alignItems: "center" }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
                <HeroOrb3D size={250} mood="sunset" energy={listening ? 1.65 : 0.9} />
                <KeyCap label="Right Alt" caption={listening ? "HOLDING" : "RELEASE"} enterFrame={4} pressFrame={holdAt} releaseFrame={releaseAt} width={275} height={90} />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                <div
                  style={{
                    borderRadius: 24,
                    padding: "30px 32px",
                    background: "linear-gradient(120deg, rgba(56,189,248,0.16), rgba(167,139,250,0.14))",
                    border: frame >= releaseAt ? "2px solid rgba(251,191,36,0.8)" : "1px solid rgba(255,255,255,0.14)",
                    minHeight: 148,
                  }}
                >
                  <div style={{ fontFamily: FONTS.display, fontSize: 13, fontWeight: 700, letterSpacing: "0.08em", color: "#7dd3fc", marginBottom: 12 }}>
                    AUTO-TYPING DIRECTLY AT CURSOR
                  </div>
                  <div style={{ fontFamily: FONTS.display, fontSize: 36, fontWeight: 600, color: "#ffffff", lineHeight: 1.32 }}>
                    {typedCount > 0 ? TYPED.slice(0, typedCount) : (
                      <span style={{ color: "rgba(255,255,255,0.45)" }}>“Speak naturally — any app, zero copy-paste...”</span>
                    )}
                    <span style={{ display: "inline-block", width: 4, height: 34, background: "#fbbf24", marginLeft: 4, verticalAlign: "middle" }} />
                  </div>
                </div>

                {/* Real captured Vaani floating pill */}
                <div style={{ display: "flex", alignItems: "center", gap: 18, opacity: pillIn }}>
                  <div style={{ borderRadius: 18, overflow: "hidden", border: "1px solid rgba(255,255,255,0.22)", boxShadow: "0 16px 38px rgba(0,0,0,0.38)", width: 320 }}>
                    <Img src={staticFile("captures/floating-pill.png")} style={{ width: "100%", display: "block" }} />
                  </div>
                  <span style={{ fontFamily: FONTS.display, fontSize: 18, color: "rgba(255,255,255,0.72)" }}>
                    Real live overlay indicator inside Vaani
                  </span>
                </div>
              </div>
            </div>
          </div>
        </AbsoluteFill>

        <OversizedCursor
          waypoints={[
            { frame: 2, x: 520, y: 1220 },
            { frame: holdAt, x: 515, y: 695, click: true },
            { frame: releaseAt, x: 1120, y: 510, click: true },
            { frame: duration - 12, x: 1580, y: 1200 },
          ]}
        />
      </AbsoluteFill>
    </CinemaSceneShell>
  );
};
