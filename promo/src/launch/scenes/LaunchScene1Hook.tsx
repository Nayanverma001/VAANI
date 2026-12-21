import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { EASINGS, FONTS, SPRINGS } from "../../theme";
import { LaunchBackdrop } from "../LaunchBackdrop";

const PAIN_CARDS = [
  { x: 110, y: 120, w: 380, rot: -6, label: "Typo Alert", body: '“Send the bock plan thankyou”', badge: "REDLINE", delay: 0 },
  { x: 1380, y: 110, w: 410, rot: 5, label: "Browser Tab #14", body: "Copy → Translate → Copy → Paste...", badge: "SLOW", delay: 3 },
  { x: 240, y: 740, w: 390, rot: 4, label: "Zoom Call • 14:32", body: "Wait — what did they just say?", badge: "MISSED", delay: 5 },
  { x: 1310, y: 730, w: 420, rot: -4, label: "Slack Draft", body: "Too slow to type in Hindi + English", badge: "FRICTION", delay: 7 },
  { x: 760, y: 90, w: 360, rot: 2, label: "Subscription", body: "2,000 word weekly limit reached", badge: "LOCKED", delay: 9 },
  { x: 790, y: 830, w: 370, rot: -2, label: "Meeting Notes", body: "45 mins recorded, zero summary", badge: "MESSY", delay: 11 },
] as const;

export const LaunchScene1Hook: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const splitFrame = Math.round(duration * 0.54);

  const pileFade = interpolate(frame, [splitFrame - 10, splitFrame + 6], [1, 0.08], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.inOut,
  });

  const headlineAIn = spring({ frame, fps, config: SPRINGS.snappy });
  const headlineAOut = interpolate(frame, [splitFrame - 10, splitFrame + 2], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const headlineBIn = spring({ frame: Math.max(0, frame - splitFrame + 2), fps, config: SPRINGS.bouncy });

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <LaunchBackdrop variant="chaos-dark" />

      {/* Chaotic dimmed pile of everyday typing friction cards */}
      <div style={{ position: "absolute", inset: 0, opacity: pileFade }}>
        {PAIN_CARDS.map((card, i) => {
          const p = spring({ frame: Math.max(0, frame - card.delay), fps, config: SPRINGS.smooth });
          const drift = Math.sin(frame * 0.05 + i * 1.4) * 10;
          const s = interpolate(p, [0, 1], [0.82, 1]);
          return (
            <div
              key={card.label}
              style={{
                position: "absolute",
                left: card.x,
                top: card.y + drift,
                width: card.w,
                padding: "20px 24px",
                borderRadius: 20,
                background: "rgba(22, 24, 38, 0.72)",
                border: "1px solid rgba(255,255,255,0.1)",
                backdropFilter: "blur(10px)",
                opacity: interpolate(p, [0, 1], [0, 0.62]),
                transform: `scale(${s.toFixed(3)}) rotate(${card.rot}deg)`,
                boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span style={{ fontFamily: FONTS.display, fontSize: 15, color: "rgba(248,250,252,0.56)", fontWeight: 500 }}>
                  {card.label}
                </span>
                <span
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    padding: "4px 9px",
                    borderRadius: 999,
                    background: "rgba(244,63,94,0.18)",
                    color: "#fda4af",
                  }}
                >
                  {card.badge}
                </span>
              </div>
              <div style={{ fontFamily: FONTS.display, fontSize: 22, color: "rgba(248,250,252,0.88)", fontWeight: 500 }}>
                {card.body}
              </div>
            </div>
          );
        })}
      </div>

      {/* Crisp vignette so center headline pops */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(65% 58% at 50% 50%, rgba(5,6,11,0.28) 0%, rgba(5,6,11,0.72) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* Centered punchy kinetic headlines */}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        {frame < splitFrame + 6 && (
          <div
            style={{
              position: "absolute",
              textAlign: "center",
              opacity: headlineAIn * headlineAOut,
              transform: `translateY(${interpolate(headlineAIn, [0, 1], [32, 0])}px) scale(${interpolate(headlineAIn, [0, 1], [0.94, 1])})`,
              fontFamily: FONTS.display,
              fontSize: 108,
              fontWeight: 600,
              letterSpacing: "-0.04em",
              color: "#f8fafc",
              textShadow: "0 18px 60px rgba(0,0,0,0.8)",
            }}
          >
            Typing slows you down.
          </div>
        )}

        {frame >= splitFrame - 4 && (
          <div
            style={{
              position: "absolute",
              textAlign: "center",
              opacity: Math.min(1, headlineBIn),
              transform: `translateY(${interpolate(headlineBIn, [0, 1], [28, 0])}px) scale(${interpolate(headlineBIn, [0, 1], [0.92, 1])})`,
              fontFamily: FONTS.display,
              fontSize: 112,
              fontWeight: 600,
              letterSpacing: "-0.04em",
              background: "linear-gradient(120deg, #ffffff 15%, #fde68a 58%, #fb7185 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            We just fixed it.
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
