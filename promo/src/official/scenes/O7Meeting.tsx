import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, at, mix, springAt } from "../../cinetic/motion";
import { CinemaSceneShell } from "../../cinetic/CinemaStage";
import { HeroOrb3D } from "../../cinetic/HeroOrb3D";
import { FONTS } from "../../theme";

const BUBBLES = [
  { who: "You (Cloned Voice)", orig: "I'll send the updated deck tonight.", trans: "मैं आज रात अपडेटेड डेक भेज दूँगा।", col: "#38bdf8", at: 6 },
  { who: "Client • hi-IN", orig: "क्या लाइव ट्रांसलेशन तैयार है?", trans: "Is the live translation ready?", col: "#f472b6", at: 28 },
  { who: "Echo Guard ✓", orig: "Zero feedback loop • Male/Female match", trans: "Gapless WebSocket PCM • 22 kHz", col: "#34d399", at: 48 },
] as const;

export const O7Meeting: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const split = Math.round(duration * 0.42);
  const beat2 = frame >= split;
  const p1 = springAt(frame, fps, 0);
  const p2 = springAt(frame, fps, split);
  const waveP = at(frame, 0, duration, EASE.linear);

  return (
    <CinemaSceneShell duration={duration} enter="zoom-in" exit="whip-left">
      <AbsoluteFill
        style={{
          background: "linear-gradient(155deg, #070c1a 0%, #172554 52%, #3b0764 100%)",
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div style={{ position: "absolute", left: "10%", right: "10%", bottom: "-18%", height: 500, borderRadius: "9999px", background: "radial-gradient(circle, rgba(244,114,182,0.42) 0%, rgba(56,189,248,0.28) 48%, transparent 72%)", filter: "blur(62px)" }} />

        {!beat2 ? (
          /* Beat 1: Voice Clone Setup Hero */
          <div style={{ display: "flex", alignItems: "center", gap: 58, opacity: p1, transform: `scale(${mix(p1, 0.9, 1)})` }}>
            <HeroOrb3D size={370} mood="meeting" energy={1.6} />
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "10px 22px", borderRadius: 99, background: "rgba(255,255,255,0.12)", width: "fit-content" }}>
                <Img src={staticFile("logos/zoom.wordmark.svg")} style={{ height: 16, filter: "brightness(0) invert(1)" }} />
                <span style={{ width: 1, height: 14, background: "rgba(255,255,255,0.3)" }} />
                <Img src={staticFile("logos/google-meet.svg")} style={{ width: 22, height: 22 }} />
                <span style={{ width: 1, height: 14, background: "rgba(255,255,255,0.3)" }} />
                <Img src={staticFile("logos/microsoft-teams.svg")} style={{ width: 22, height: 22 }} />
              </div>
              <div style={{ fontFamily: FONTS.display, fontSize: 84, fontWeight: 800, letterSpacing: "-0.04em", color: "#fff", lineHeight: 1.02 }}>
                Clone your voice.
                <br />
                <span style={{ color: "#f472b6" }}>Zero echo.</span>
              </div>
              {/* Animated voiceprint bars */}
              <div style={{ display: "flex", alignItems: "center", gap: 7, height: 52 }}>
                {Array.from({ length: 28 }).map((_, i) => {
                  const h = 14 + Math.abs(Math.sin(waveP * 24 + i * 0.55)) * 38;
                  return (
                    <span
                      key={i}
                      style={{
                        width: 6,
                        height: h,
                        borderRadius: 99,
                        background: i % 2 === 0 ? "#38bdf8" : "#f472b6",
                      }}
                    />
                  );
                })}
                <span style={{ marginLeft: 14, fontFamily: FONTS.display, fontSize: 18, fontWeight: 700, color: "#a7f3d0" }}>
                  ✓ Profile Ready
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* Beat 2: Two-way live translation stream */
          <div style={{ width: 1460, display: "grid", gridTemplateColumns: "0.72fr 1.28fr", gap: 40, alignItems: "center", opacity: p2 }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
              <HeroOrb3D size={350} mood="meeting" energy={1.55} spinOffset={1.5} />
              <div style={{ fontFamily: FONTS.display, fontSize: 24, fontWeight: 700, color: "#fff" }}>
                Live Two-Way Interpreter
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              {BUBBLES.map((b) => {
                const bp = springAt(frame - split, fps, b.at);
                return (
                  <div
                    key={b.who}
                    style={{
                      padding: "24px 30px",
                      borderRadius: 24,
                      background: "rgba(15,23,42,0.82)",
                      border: `1.5px solid ${b.col}88`,
                      backdropFilter: "blur(20px)",
                      boxShadow: "0 24px 60px rgba(0,0,0,0.42)",
                      opacity: bp,
                      transform: `translate3d(${mix(bp, 80, 0)}px, 0, 0)`,
                    }}
                  >
                    <div style={{ fontFamily: FONTS.display, fontSize: 16, fontWeight: 700, color: b.col, marginBottom: 6 }}>{b.who}</div>
                    <div style={{ fontFamily: FONTS.devanagari, fontSize: 20, color: "rgba(255,255,255,0.68)" }}>{b.orig}</div>
                    <div style={{ fontFamily: FONTS.devanagari, fontSize: 29, fontWeight: 700, color: "#fff", marginTop: 4 }}>{b.trans}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </AbsoluteFill>
    </CinemaSceneShell>
  );
};
