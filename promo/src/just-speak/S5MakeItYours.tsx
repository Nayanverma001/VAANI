import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { EASE, at, mix } from "../cinetic/motion";
import { AMBER, AmberPulseOrb, BG_DEEP, FilmCaption, LightSweep, RimCard } from "./shared";
import { FONTS } from "../theme";

/**
 * Act 5 — Make it yours (0:36–0:48 / 720f @ 60fps)
 * A: Dictionary highlight -> corrected -> "Learned." -> next sentence right
 * B: Waveform morphing -> "Voice" toggle glows on amber
 * C: Meeting window -> translated voice speaks back in user's own cloned voice
 */
export const S5MakeItYours: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const seg = duration / 3; // 240f each
  const part = frame < seg ? 0 : frame < seg * 2 ? 1 : 2;
  const lf = frame - part * seg;

  return (
    <AbsoluteFill style={{ background: BG_DEEP, overflow: "hidden" }}>
      {/* Dynamic softly blurred real screenshot backdrop per sub-beat */}
      <Img
        src={staticFile(
          part === 0
            ? "captures/dictionary.png"
            : part === 1
              ? "captures/user/s02-fonts-orbs.jpg"
              : "captures/user/s04-privacy.jpg"
        )}
        style={{
          position: "absolute",
          width: "110%",
          height: "110%",
          left: "-5%",
          top: "-5%",
          objectFit: "cover",
          opacity: 0.2,
          filter: "blur(22px)",
          transform: `scale(${mix(at(lf, 0, seg, EASE.smoothInOut), 1.0, 1.08).toFixed(3)})`,
        }}
      />

      {part === 0 && (
        /* A: Dictionary */
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
          <RimCard
            active={lf > 90}
            style={{
              width: 1120,
              borderRadius: 28,
              padding: "46px 54px",
              opacity: at(lf, 0, 28, EASE.expoOut),
              transform: `translateY(${mix(at(lf, 0, 28, EASE.expoOut), 28, 0)}px)`,
            }}
          >
            <LightSweep start={16} dur={48} opacity={0.18} />
            <div style={{ fontFamily: FONTS.display, fontSize: 15, fontWeight: 700, letterSpacing: "0.12em", color: AMBER, marginBottom: 20 }}>
              CUSTOM DICTIONARY
            </div>
            <div style={{ fontFamily: FONTS.display, fontSize: 42, fontWeight: 500, color: "#fff", lineHeight: 1.5 }}>
              {lf < 130 ? (
                <>
                  Testing the new{" "}
                  <span
                    style={{
                      padding: "2px 10px",
                      borderRadius: 10,
                      background: lf > 36 && lf < 92 ? "rgba(245,158,11,0.28)" : "transparent",
                      borderBottom: lf > 36 && lf < 92 ? `2px solid ${AMBER}` : "2px solid transparent",
                      color: lf >= 92 ? "#fde68a" : "#fff",
                    }}
                  >
                    {lf >= 92 ? "Vaani" : "Vani"}
                  </span>{" "}
                  release build.
                </>
              ) : (
                <>
                  Sending the <span style={{ color: "#fde68a", fontWeight: 700 }}>Vaani</span> launch notes tonight.
                </>
              )}
            </div>
            {/* Small "Learned." card sliding in */}
            <div
              style={{
                marginTop: 28,
                display: "inline-flex",
                alignItems: "center",
                gap: 12,
                padding: "12px 24px",
                borderRadius: 999,
                background: "rgba(245,158,11,0.18)",
                border: "1.5px solid rgba(251,191,36,0.65)",
                opacity: at(lf, 88, 24, EASE.expoOut),
                transform: `translateX(${mix(at(lf, 88, 24, EASE.expoOut), -30, 0)}px)`,
              }}
            >
              <span style={{ color: AMBER, fontWeight: 800 }}>✓</span>
              <span style={{ fontFamily: FONTS.display, fontSize: 20, fontWeight: 700, color: "#fef3c7" }}>
                Learned.
              </span>
            </div>
          </RimCard>
        </AbsoluteFill>
      )}

      {part === 1 && (
        /* B: Voice waveform morph + glowing "Voice" toggle */
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
          <RimCard
            active={lf > 100}
            style={{
              width: 1120,
              borderRadius: 28,
              padding: "46px 54px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 34,
              opacity: at(lf, 0, 26, EASE.expoOut),
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, height: 92 }}>
              {Array.from({ length: 34 }).map((_, i) => {
                const morph = at(lf, 50, 80, EASE.smoothInOut);
                const w1 = Math.sin(lf / 11 + i * 0.45) * 32;
                const w2 = Math.cos(lf / 8 + i * 0.7) * 40;
                const h = 16 + Math.abs(mix(morph, w1, w2));
                return (
                  <span
                    key={i}
                    style={{
                      width: 8,
                      height: h,
                      borderRadius: 99,
                      background: morph > 0.5 ? AMBER : "rgba(255,255,255,0.68)",
                      boxShadow: morph > 0.5 ? "0 0 14px rgba(245,158,11,0.5)" : undefined,
                    }}
                  />
                );
              })}
            </div>

            {/* Toggle labelled "Voice" flipping & glowing warm amber */}
            <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
              <span style={{ fontFamily: FONTS.display, fontSize: 30, fontWeight: 600, color: "#fff" }}>
                Voice
              </span>
              <div
                style={{
                  position: "relative",
                  width: 96,
                  height: 48,
                  borderRadius: 999,
                  background: lf > 96 ? AMBER : "rgba(255,255,255,0.16)",
                  boxShadow: lf > 96 ? "0 0 34px rgba(245,158,11,0.65)" : undefined,
                  border: "1px solid rgba(255,255,255,0.22)",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    top: 5,
                    left: mix(at(lf, 92, 22, EASE.expoOut), 6, 52),
                    width: 36,
                    height: 36,
                    borderRadius: 99,
                    background: "#ffffff",
                  }}
                />
              </div>
              <span style={{ fontFamily: FONTS.display, fontSize: 20, color: lf > 96 ? "#fde68a" : "rgba(255,255,255,0.45)", fontWeight: 600 }}>
                {lf > 96 ? "Cloned Profile Active" : "Original"}
              </span>
            </div>
          </RimCard>
        </AbsoluteFill>
      )}

      {part === 2 && (
        /* C: Meetings — translated speech back in user's own cloned voice */
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
          <RimCard
            active
            style={{
              width: 1180,
              borderRadius: 28,
              padding: "42px 50px",
              display: "grid",
              gridTemplateColumns: "220px 1fr",
              gap: 40,
              alignItems: "center",
              opacity: at(lf, 0, 26, EASE.expoOut),
            }}
          >
            <AmberPulseOrb size={180} energy={1.05} />
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <Img src={staticFile("logos/google-meet.svg")} style={{ width: 26, height: 26 }} />
                  <span style={{ fontFamily: FONTS.display, fontSize: 22, fontWeight: 600, color: "#fff" }}>
                    Live Meeting
                  </span>
                </div>
                <span style={{ fontFamily: FONTS.display, fontSize: 14, fontWeight: 700, padding: "6px 14px", borderRadius: 99, background: "rgba(245,158,11,0.18)", color: "#fde68a" }}>
                  Speaking in your voice
                </span>
              </div>
              <div style={{ fontFamily: FONTS.display, fontSize: 32, fontWeight: 500, color: "#fff", lineHeight: 1.4 }}>
                “We’ll share the updated prototype before Friday.”
              </div>
              <div style={{ fontFamily: FONTS.display, fontSize: 19, color: "rgba(255,255,255,0.62)" }}>
                Two-way real-time translation • Zero echo
              </div>
            </div>
          </RimCard>
        </AbsoluteFill>
      )}

      <FilmCaption text="Your words. Your voice. Your meetings." opacity={at(frame, 18, 28)} />
    </AbsoluteFill>
  );
};
