import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, at, logScale, mix, springAt } from "../motion";
import { CinemaSceneShell } from "../CinemaStage";
import { FONTS } from "../../theme";

const FRICTION = [
  { x: 180, y: 170, z: -90, r: -7, app: "logos/slack.svg", title: "Draft stuck", msg: "Typing Hindi + English takes forever", tag: "SLOW" },
  { x: 1320, y: 145, z: -40, r: 6, app: "logos/gmail.svg", title: "Email reply", msg: "Copy → Google Translate → Paste", tag: "TAB HOP" },
  { x: 150, y: 740, z: 40, r: 5, app: "logos/zoom.wordmark.svg", title: "Live call", msg: "Wait — what did they just say?", tag: "MISSED" },
  { x: 1340, y: 720, z: 20, r: -6, app: "logos/visual-studio-code.svg", title: "Typo alert", msg: "“Send the bock plan thankyou”", tag: "ERROR" },
  { x: 740, y: 105, z: -140, r: 2, app: "logos/whatsapp.svg", title: "Paywall", msg: "Weekly 2,000 word limit reached", tag: "LOCKED" },
  { x: 720, y: 830, z: -60, r: -3, app: "logos/google-meet.svg", title: "Call ended", msg: "45 minutes recorded. Zero notes.", tag: "MESSY" },
] as const;

export const C1Hook: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Continuous camera push + slight dramatic bank into the opening pain chaos
  const camP = at(frame, 0, duration, EASE.smoothInOut);
  const camZoom = logScale(0.92, 1.18, camP);
  const camTiltX = mix(camP, 9, -2);
  const camTiltY = mix(camP, -5, 4);

  const flipAt = Math.round(duration * 0.56);
  const collapseP = at(frame, flipAt - 12, 14, EASE.expoIn);
  const line1Out = at(frame, flipAt - 10, 8, EASE.expoIn);
  const line2In = at(frame, flipAt - 2, 14, EASE.expoOut);

  return (
    <CinemaSceneShell duration={duration} enter="none" exit="zoom-in">
      {/* Bright luminous pearl-obsidian contrast stage */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(170deg, #050a1a 0%, #0b193f 56%, #132559 100%)",
          perspective: 1800,
          overflow: "hidden",
        }}
      >
        {/* Dynamic glowing amber aurora ribbon reacting early */}
        <div
          style={{
            position: "absolute",
            left: "-12%",
            right: "-12%",
            bottom: "-18%",
            height: 520,
            borderRadius: "9999px",
            background:
              "radial-gradient(ellipse at 50% 60%, rgba(251,146,60,0.52) 0%, rgba(244,114,182,0.28) 44%, transparent 72%)",
            filter: "blur(58px)",
            transform: `scale(${(1 + collapseP * 0.35).toFixed(3)})`,
          }}
        />

        {/* True 3D depth plane holding real app logos + friction cards rushing inward */}
        <AbsoluteFill
          style={{
            transformStyle: "preserve-3d",
            transform: `scale(${camZoom.toFixed(4)}) rotateX(${camTiltX.toFixed(2)}deg) rotateY(${camTiltY.toFixed(2)}deg)`,
          }}
        >
          {FRICTION.map((card, idx) => {
            const enter = springAt(frame, fps, idx * 2);
            const pullToCenter = collapseP;
            const cx = mix(pullToCenter, card.x, 780);
            const cy = mix(pullToCenter, card.y, 480);
            const cz = mix(pullToCenter, card.z, -420);
            const s = mix(enter, 0.72, 1) * mix(pullToCenter, 1, 0.2);

            return (
              <div
                key={card.title}
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  width: 410,
                  padding: "22px 26px",
                  borderRadius: 24,
                  background: "rgba(255,255,255,0.08)",
                  border: "1px solid rgba(255,255,255,0.18)",
                  backdropFilter: "blur(16px)",
                  boxShadow: "0 24px 64px rgba(0,0,0,0.45)",
                  opacity: mix(enter, 0, 0.88) * (1 - pullToCenter),
                  transform: `translate3d(${cx}px, ${cy}px, ${cz}px) scale(${s.toFixed(3)}) rotateZ(${card.r + pullToCenter * (idx % 2 ? 18 : -18)}deg)`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <Img src={staticFile(card.app)} style={{ width: 24, height: 24, objectFit: "contain" }} />
                    <span style={{ fontFamily: FONTS.display, fontSize: 16, fontWeight: 600, color: "rgba(255,255,255,0.82)" }}>
                      {card.title}
                    </span>
                  </div>
                  <span
                    style={{
                      fontFamily: FONTS.display,
                      fontSize: 12,
                      fontWeight: 700,
                      padding: "4px 10px",
                      borderRadius: 99,
                      background: "rgba(251,113,133,0.22)",
                      color: "#fecdd3",
                    }}
                  >
                    {card.tag}
                  </span>
                </div>
                <div style={{ fontFamily: FONTS.display, fontSize: 22, color: "rgba(255,255,255,0.92)", fontWeight: 500 }}>
                  {card.msg}
                </div>
              </div>
            );
          })}
        </AbsoluteFill>

        {/* Crisp typography on top, zero static holds */}
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
          <div
            style={{
              position: "absolute",
              fontFamily: FONTS.display,
              fontSize: 112,
              fontWeight: 600,
              letterSpacing: "-0.04em",
              color: "#ffffff",
              opacity: at(frame, 0, 8) * (1 - line1Out),
              transform: `scale(${mix(at(frame, 0, 12), 1.18, 1) * mix(line1Out, 1, 1.18)}) translateY(${mix(line1Out, 0, -30)}px)`,
              textShadow: "0 20px 60px rgba(0,0,0,0.65)",
            }}
          >
            Typing is way too slow.
          </div>

          <div
            style={{
              position: "absolute",
              fontFamily: FONTS.display,
              fontSize: 82,
              fontWeight: 600,
              letterSpacing: "-0.035em",
              textAlign: "center",
              lineHeight: 1.08,
              background: "linear-gradient(110deg, #ffffff 10%, #bae6fd 52%, #fde68a 96%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              opacity: line2In,
              transform: `scale(${mix(line2In, 0.84, 1.04)}) translateY(${mix(line2In, 40, 0)}px)`,
            }}
          >
            Think in Hindi.
            <br />
            Write in English.
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    </CinemaSceneShell>
  );
};
