import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { EASINGS, FONTS, SPRINGS } from "../../theme";
import { VaaniMark } from "../../components/VaaniOrb";
import { IridescentOrb } from "../IridescentOrb";
import { LaunchBackdrop } from "../LaunchBackdrop";

export const LaunchScene2Reveal: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const phase2 = Math.round(duration * 0.44);

  const line1In = spring({ frame: Math.max(0, frame - 4), fps, config: SPRINGS.smooth });
  const line1Out = interpolate(frame, [phase2 - 10, phase2 + 2], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const line2In = spring({ frame: Math.max(0, frame - phase2), fps, config: SPRINGS.smooth });
  const orbShiftX = interpolate(frame, [phase2 - 8, phase2 + 18], [0, -18], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.unslop,
  });

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <LaunchBackdrop variant="cream-aura" />

      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        {/* Clean glowing hero orb beside crisp dark editorial copy — echoing the iconic cream reveal */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 44,
            transform: `translateX(${orbShiftX}px)`,
          }}
        >
          {frame < phase2 + 4 && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 40,
                opacity: line1In * line1Out,
                transform: `translateY(${interpolate(line1In, [0, 1], [24, 0])}px)`,
              }}
            >
              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 112,
                  fontWeight: 600,
                  letterSpacing: "-0.04em",
                  color: "#0f172a",
                }}
              >
                Hi, I&apos;m <span style={{ color: "#4f46e5" }}>Vaani</span>.
              </div>
              <IridescentOrb size={240} enterFrame={2} lightSurface>
                <div
                  style={{
                    padding: 18,
                    borderRadius: 28,
                    background: "rgba(15, 23, 42, 0.78)",
                    boxShadow: "0 12px 32px rgba(15,23,42,0.3)",
                    display: "flex",
                  }}
                >
                  <VaaniMark size={70} framed={false} />
                </div>
              </IridescentOrb>
            </div>
          )}

          {frame >= phase2 - 2 && (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 28,
                opacity: Math.min(1, line2In),
                transform: `translateY(${interpolate(line2In, [0, 1], [28, 0])}px)`,
              }}
            >
              <IridescentOrb size={180} enterFrame={phase2 - 2} lightSurface energy={1.25}>
                <div
                  style={{
                    padding: 14,
                    borderRadius: 24,
                    background: "rgba(15, 23, 42, 0.82)",
                    display: "flex",
                  }}
                >
                  <VaaniMark size={54} framed={false} />
                </div>
              </IridescentOrb>
              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 88,
                  fontWeight: 600,
                  letterSpacing: "-0.038em",
                  color: "#0f172a",
                  textAlign: "center",
                  lineHeight: 1.06,
                }}
              >
                Your voice workspace
                <br />
                <span style={{ color: "#4f46e5" }}>for Windows.</span>
              </div>
            </div>
          )}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
