import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, at, logScale, mix, springAt } from "../../cinetic/motion";
import { CinemaSceneShell } from "../../cinetic/CinemaStage";
import { FONTS } from "../../theme";

export const O1Hook: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Atlas-style pure-white ultra-minimal punch -> instant obsidian STOP slam!
  const flipAt = Math.round(duration * 0.56);
  const isDark = frame >= flipAt;
  const beat1In = at(frame, 0, 12, EASE.expoOut);
  const beat1Scale = logScale(1.06, 0.96, at(frame, 0, flipAt, EASE.smoothInOut));
  const stopIn = springAt(frame, fps, flipAt, { mass: 0.7, damping: 18, stiffness: 360 });
  const shock = at(frame, flipAt, 22, EASE.expoOut);

  return (
    <CinemaSceneShell duration={duration} enter="none" exit="zoom-in">
      <AbsoluteFill
        style={{
          background: isDark
            ? "radial-gradient(75% 70% at 50% 50%, #1c1e38 0%, #06070f 75%)"
            : "#ffffff",
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {!isDark ? (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 18,
              opacity: beat1In,
              transform: `scale(${beat1Scale.toFixed(4)}) translateY(${mix(beat1In, 34, 0)}px)`,
            }}
          >
            <div
              style={{
                fontFamily: FONTS.display,
                fontSize: 108,
                fontWeight: 600,
                letterSpacing: "-0.045em",
                color: "#0f172a",
                lineHeight: 1.02,
              }}
            >
              Still typing everything?
            </div>
            {/* Live blinking cursor accent mimicking a tired doc */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "12px 26px",
                borderRadius: 999,
                background: "#f1f5f9",
                border: "1px solid rgba(15,23,42,0.08)",
                fontFamily: FONTS.display,
                fontSize: 26,
                color: "#64748b",
              }}
            >
              <span>backspace • retype • repeat</span>
              <span
                style={{
                  width: 3,
                  height: 28,
                  background: frame % 16 < 8 ? "#0f172a" : "transparent",
                }}
              />
            </div>
          </div>
        ) : (
          <>
            {/* Radial shockwave ring */}
            <div
              style={{
                position: "absolute",
                width: mix(shock, 180, 1280),
                height: mix(shock, 180, 1280),
                borderRadius: "9999px",
                border: "2.5px solid rgba(56,189,248,0.55)",
                opacity: 1 - shock,
              }}
            />
            <div
              style={{
                fontFamily: FONTS.display,
                fontSize: 240,
                fontWeight: 800,
                letterSpacing: "-0.06em",
                background: "linear-gradient(120deg, #ffffff 10%, #7dd3fc 52%, #fde68a 95%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                transform: `scale(${mix(stopIn, 1.48, 1)})`,
                textShadow: "0 24px 80px rgba(56,189,248,0.3)",
              }}
            >
              Stop.
            </div>
          </>
        )}
      </AbsoluteFill>
    </CinemaSceneShell>
  );
};
