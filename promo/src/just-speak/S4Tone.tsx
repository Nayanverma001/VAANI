import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { EASE, at, mix } from "../cinetic/motion";
import { AMBER, BG_DEEP, FilmCaption, LightSweep, RimCard } from "./shared";
import { FONTS } from "../theme";

const CARDS = [
  {
    app: "WhatsApp",
    logo: "logos/whatsapp.svg",
    tone: "Casual",
    text: "“Hey, can we push Friday's call by an hour?”",
    fromX: -180,
    fromY: 0,
    delay: 14,
  },
  {
    app: "Gmail",
    logo: "logos/gmail.svg",
    tone: "Formal",
    text: "“Could we kindly reschedule Friday's call by one hour?”",
    fromX: 0,
    fromY: 160,
    delay: 28,
  },
  {
    app: "VS Code",
    logo: "logos/visual-studio-code.svg",
    tone: "Clean",
    text: "// TODO: move Friday sync +1h",
    fromX: 180,
    fromY: 0,
    delay: 42,
  },
] as const;

/**
 * Act 4 — Feature 3: Tone that fits (0:28–0:36 / 480f @ 60fps)
 * One spoken sentence -> three results slide in from 3 directions side by side.
 */
export const S4Tone: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const exitP = at(frame, duration - 34, 34, EASE.power4In);

  return (
    <AbsoluteFill style={{ background: BG_DEEP, overflow: "hidden" }}>
      <Img
        src={staticFile("captures/user/s06-styles.jpg")}
        style={{
          position: "absolute",
          width: "110%",
          height: "110%",
          left: "-5%",
          top: "-5%",
          objectFit: "cover",
          opacity: 0.18,
          filter: "blur(24px)",
        }}
      />

      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          padding: "0 86px",
          opacity: 1 - exitP,
          transform: `scale(${mix(exitP, 1, 0.94)})`,
        }}
      >
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 30, width: "100%", maxWidth: 1680 }}>
          {CARDS.map((c, i) => {
            const p = at(frame, c.delay, 38, EASE.expoOut);
            return (
              <RimCard
                key={c.app}
                active={i === 1}
                style={{
                  borderRadius: 26,
                  padding: "36px 34px",
                  minHeight: 280,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  opacity: p,
                  transform: `translate3d(${mix(p, c.fromX, 0)}px, ${mix(p, c.fromY, 0)}px, 0) scale(${mix(p, 0.92, 1)})`,
                }}
              >
                <LightSweep start={c.delay + 20} dur={46} opacity={0.18} />
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <Img src={staticFile(c.logo)} style={{ width: 26, height: 26 }} />
                    <span style={{ fontFamily: FONTS.display, fontSize: 19, fontWeight: 600, color: "#fff" }}>{c.app}</span>
                  </div>
                  <span
                    style={{
                      fontFamily: FONTS.display,
                      fontSize: 14,
                      fontWeight: 700,
                      padding: "6px 14px",
                      borderRadius: 99,
                      background: "rgba(245,158,11,0.16)",
                      border: "1px solid rgba(251,191,36,0.45)",
                      color: AMBER,
                    }}
                  >
                    {c.tone}
                  </span>
                </div>
                <div
                  style={{
                    fontFamily: i === 2 ? "monospace" : FONTS.display,
                    fontSize: i === 2 ? 25 : 29,
                    fontWeight: i === 2 ? 600 : 500,
                    color: i === 2 ? "#fde68a" : "#fff",
                    lineHeight: 1.4,
                    marginTop: 28,
                  }}
                >
                  {c.text}
                </div>
              </RimCard>
            );
          })}
        </div>
      </AbsoluteFill>

      <FilmCaption
        text="Same voice. Right tone. Every app."
        opacity={at(frame, 36, 28) * (1 - exitP)}
      />
    </AbsoluteFill>
  );
};
