import React from "react";
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { KineticText } from "../components/KineticText";
import { LayoutMode, StageFrame } from "../components/StageFrame";
import { COLORS, EASINGS, FONTS, SPRINGS } from "../theme";

export type Scene6ThemesPrivacyProps = {
  layout: LayoutMode;
};

const STUDIO_SHOWCASE = [
  {
    src: "captures/studio-dark-lightfall.png",
    title: "Obsidian Night · Star Burst",
    subtitle: "Wireframe Ball Orb",
  },
  {
    src: "captures/studio-daylight.png",
    title: "Arctic Daylight · Shape Waves",
    subtitle: "WebGPU Interactive Surface",
  },
  {
    src: "captures/studio-ocean-fog.png",
    title: "Ocean Mist · Fog Sphere",
    subtitle: "8 Offline Font Presets",
  },
] as const;

const GUARANTEES = [
  { label: "No Word Caps", detail: "Unlimited use" },
  { label: "BYOK · Keychain", detail: "Sarvam · Groq · Gemini" },
  { label: "RAM-Only Audio", detail: "Local SQLite" },
] as const;

/**
 * Scene 6 (20.8s - 24.4s · 108 frames): Studio Visual Customizer & Local-First BYOK Privacy.
 * Cycles crisp verified desktop captures cleanly in 3D perspective frames alongside trust pills.
 */
export const Scene6ThemesPrivacy: React.FC<Scene6ThemesPrivacyProps> = ({ layout }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isWide = layout === "wide";

  const activeCard = frame < 36 ? 0 : frame < 72 ? 1 : 2;
  const activeItem = STUDIO_SHOWCASE[activeCard];

  const cardEnter = spring({
    frame,
    fps,
    config: SPRINGS.smooth,
  });

  const panX = interpolate(frame, [0, 108], [16, -16], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.smoothOut,
  });

  return (
    <StageFrame layout={layout} durationInFrames={108}>
      <div
        style={{
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: isWide ? 28 : 34,
        }}
      >
        <KineticText
          lines={["Make it yours.", "Zero word limits."]}
          startFrame={2}
          fontSize={isWide ? 66 : 68}
          accentWord="limits."
        />

        {/* Framed 3D perspective screenshot deck showcasing real desktop themes */}
        <div
          style={{
            position: "relative",
            width: "100%",
            maxWidth: isWide ? 820 : 780,
            aspectRatio: "16 / 10",
            borderRadius: 24,
            overflow: "hidden",
            border: `1px solid ${COLORS.borderAccent}`,
            boxShadow:
              "0 28px 72px rgba(0, 0, 0, 0.72), 0 0 40px rgba(225, 29, 72, 0.16)",
            opacity: interpolate(frame, [0, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
            transform: `perspective(1600px) rotateX(${interpolate(cardEnter, [0, 1], [6, 1.5]).toFixed(2)}deg) rotateY(${(panX * 0.18).toFixed(2)}deg) scale(${interpolate(cardEnter, [0, 1], [0.96, 1]).toFixed(4)})`,
          }}
        >
          {STUDIO_SHOWCASE.map((shot, idx) => {
            const start = idx * 36;
            const end = (idx + 1) * 36;
            const fadeIn =
              idx === 0
                ? 1
                : interpolate(frame, [start - 6, start + 4], [0, 1], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  });
            const fadeOut =
              idx === STUDIO_SHOWCASE.length - 1
                ? 1
                : 1 -
                  interpolate(frame, [end - 6, end + 4], [0, 1], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  });
            const opacity = Math.max(0, Math.min(1, fadeIn * fadeOut));
            const zoom = interpolate(frame, [start, end], [1.0, 1.03], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            return (
              <Img
                key={shot.src}
                src={staticFile(shot.src)}
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  opacity,
                  transform: `scale(${zoom.toFixed(4)}) translate3d(${(panX * 0.4).toFixed(1)}px, 0, 0)`,
                }}
              />
            );
          })}

          {/* Subtle dark vignette keeping bright theme captures harmonious on Obsidian stage */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              boxShadow: "inset 0 0 64px rgba(12, 10, 9, 0.36)",
              pointerEvents: "none",
            }}
          />

          {/* Crisp overlay metadata pill */}
          <div
            style={{
              position: "absolute",
              left: 18,
              bottom: 18,
              padding: "10px 18px",
              borderRadius: 999,
              backgroundColor: "rgba(12, 10, 9, 0.84)",
              border: `1px solid ${COLORS.borderSubtle}`,
              backdropFilter: "blur(12px)",
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: 999,
                backgroundColor: COLORS.amberWarm,
              }}
            />
            <span
              style={{
                fontFamily: FONTS.display,
                fontSize: 18,
                fontWeight: 600,
                color: COLORS.textPrimary,
              }}
            >
              {activeItem.title}
            </span>
            <span
              style={{
                fontFamily: FONTS.display,
                fontSize: 17,
                color: COLORS.textSecondary,
              }}
            >
              · {activeItem.subtitle}
            </span>
          </div>
        </div>

        {/* Zero-limit BYOK & privacy trust pills */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: 12,
          }}
        >
          {GUARANTEES.map((g, idx) => {
            const p = spring({
              frame: Math.max(0, frame - (16 + idx * 5)),
              fps,
              config: SPRINGS.snappy,
            });
            return (
              <div
                key={g.label}
                style={{
                  padding: "12px 20px",
                  borderRadius: 16,
                  backgroundColor: COLORS.surfacePill,
                  border: `1px solid ${COLORS.borderSubtle}`,
                  opacity: p,
                  transform: `translate3d(0, ${interpolate(p, [0, 1], [12, 0]).toFixed(1)}px, 0)`,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 2,
                }}
              >
                <span
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 20,
                    fontWeight: 600,
                    color: COLORS.textPrimary,
                  }}
                >
                  {g.label}
                </span>
                <span
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 16,
                    color: COLORS.amberWarm,
                  }}
                >
                  {g.detail}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </StageFrame>
  );
};
