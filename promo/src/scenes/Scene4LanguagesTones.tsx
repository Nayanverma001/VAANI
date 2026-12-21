import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { Cursor, CursorWaypoint } from "../components/Cursor";
import { GlassCard } from "../components/GlassCard";
import { KineticText } from "../components/KineticText";
import { LANGUAGE_SAMPLES, LanguageChips } from "../components/LanguageChips";
import { LayoutMode, StageFrame } from "../components/StageFrame";
import { COLORS, EASINGS, FONTS } from "../theme";

export type Scene4LanguagesTonesProps = {
  layout: LayoutMode;
};

const TONES = [
  {
    id: "casual",
    label: "Casual",
    output: "Bhai, let's meet tomorrow at 10 AM — link bhej dunga.",
  },
  {
    id: "formal",
    label: "Formal",
    output: "Could we please schedule our meeting for tomorrow at 10:00 AM?",
  },
  {
    id: "pro",
    label: "Pro",
    output: "Proposed: Tomorrow at 10:00 AM. Meeting link attached.",
  },
  {
    id: "exact",
    label: "Exact",
    output: "kal subah 10 baje meeting rakhte hain link share kar dena",
  },
] as const;

/**
 * Scene 4 (11.2s - 16.0s · 144 frames): 20 Languages, Native/Hinglish Scripts,
 * Personal Dictionary learning, and Live Tone & Per-App switching.
 */
export const Scene4LanguagesTones: React.FC<Scene4LanguagesTonesProps> = ({ layout }) => {
  const frame = useCurrentFrame();
  const isWide = layout === "wide";
  const inTonePhase = frame >= 70;

  // Language cycling across 0..70 frames
  const langIdx = frame < 24 ? 0 : frame < 48 ? 1 : 2;
  const currentLang = LANGUAGE_SAMPLES[langIdx];

  // Tone cycling via curved cursor clicks across 70..144 frames
  const activeToneIdx = frame < 76 ? 0 : frame < 104 ? 1 : 2;
  const currentTone = TONES[activeToneIdx];

  const langOpacity =
    interpolate(frame, [0, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
    (1 - interpolate(frame, [62, 74], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));

  const toneOpacity = interpolate(frame, [66, 78], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.unslop,
  });

  const dictBadgeOpacity = interpolate(frame, [30, 42, 60, 72], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const cursorWaypoints: CursorWaypoint[] = isWide
    ? [
        { frame: 68, x: 1120, y: 660 },
        { frame: 76, x: 1240, y: 434, click: true },
        { frame: 104, x: 1435, y: 434, click: true },
        { frame: 128, x: 1510, y: 458 },
      ]
    : [
        { frame: 68, x: 560, y: 1140 },
        { frame: 76, x: 448, y: 892, click: true },
        { frame: 104, x: 630, y: 892, click: true },
        { frame: 128, x: 690, y: 920 },
      ];

  const panel = (
    <GlassCard
      enterFrame={2}
      initialRotateX={6}
      initialRotateY={4}
      targetRotateX={1}
      targetRotateY={0}
      glowAccent
      padding={isWide ? 34 : 30}
      style={{ width: "100%", maxWidth: isWide ? 840 : 790 }}
    >
      {/* Top Studio telemetry bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 22,
          paddingBottom: 16,
          borderBottom: `1px solid ${COLORS.borderSubtle}`,
        }}
      >
        <span
          style={{
            fontFamily: FONTS.display,
            fontSize: 18,
            fontWeight: 600,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: COLORS.amberWarm,
          }}
        >
          {inTonePhase ? "Tones · Per-App Auto Rules" : "20 Built-In Languages · Native & Roman"}
        </span>
        <span
          style={{
            padding: "5px 12px",
            borderRadius: 999,
            backgroundColor: "rgba(245, 241, 234, 0.06)",
            border: `1px solid ${COLORS.borderSubtle}`,
            fontFamily: FONTS.display,
            fontSize: 16,
            color: COLORS.textSecondary,
          }}
        >
          {inTonePhase ? "Gmail · WhatsApp · VS Code" : "11 Indian + 9 Global"}
        </span>
      </div>

      {/* Layered Grid container switching smoothly between Languages view and Tones view */}
      <div style={{ position: "relative", display: "grid" }}>
        {/* Sub-beat A: Language & Script Switcher */}
        <div
          style={{
            gridArea: "1 / 1",
            opacity: langOpacity,
            display: "flex",
            flexDirection: "column",
            gap: 20,
          }}
        >
          <LanguageChips activeIndex={langIdx} />

          <div
            style={{
              padding: "20px 22px",
              borderRadius: 18,
              backgroundColor: "rgba(12, 10, 9, 0.72)",
              border: `1px solid ${COLORS.borderSubtle}`,
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 16,
                  fontWeight: 600,
                  color: COLORS.textMuted,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                Heard
              </span>
              <span
                style={{
                  padding: "4px 12px",
                  borderRadius: 999,
                  backgroundColor: "rgba(245, 158, 11, 0.14)",
                  fontFamily: FONTS.display,
                  fontSize: 16,
                  fontWeight: 600,
                  color: COLORS.amberWarm,
                }}
              >
                {currentLang.scriptBadge}
              </span>
            </div>

            <div
              style={{
                fontFamily:
                  currentLang.scriptFont === "tamil" ? FONTS.tamil : FONTS.devanagari,
                fontSize: 27,
                color: COLORS.textSecondary,
              }}
            >
              “{currentLang.nativeLine}”
            </div>

            <div
              style={{
                paddingTop: 12,
                borderTop: `1px solid ${COLORS.borderSubtle}`,
                fontFamily: FONTS.display,
                fontSize: 28,
                fontWeight: 500,
                color: COLORS.textPrimary,
                lineHeight: 1.35,
              }}
            >
              {currentLang.outputLine}
            </div>
          </div>

          {/* Inline Personal Dictionary micro-pill */}
          <div
            style={{
              alignSelf: "center",
              padding: "10px 20px",
              borderRadius: 999,
              backgroundColor: "rgba(225, 29, 72, 0.14)",
              border: `1px solid ${COLORS.borderAccent}`,
              fontFamily: FONTS.display,
              fontSize: 20,
              color: COLORS.textPrimary,
              opacity: dictBadgeOpacity,
              transform: `translate3d(0, ${interpolate(dictBadgeOpacity, [0, 1], [8, 0]).toFixed(1)}px, 0)`,
            }}
          >
            Personal Dictionary · <span style={{ color: COLORS.textSecondary }}>wani</span> →{" "}
            <strong style={{ color: COLORS.amberWarm }}>Vaani</strong>
          </div>
        </div>

        {/* Sub-beat B: Interactive Tone Selector */}
        <div
          style={{
            gridArea: "1 / 1",
            opacity: toneOpacity,
            display: "flex",
            flexDirection: "column",
            gap: 22,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 12,
            }}
          >
            {TONES.map((tone, idx) => {
              const active = idx === activeToneIdx;
              return (
                <div
                  key={tone.id}
                  style={{
                    flex: 1,
                    textAlign: "center",
                    padding: "14px 12px",
                    borderRadius: 14,
                    backgroundColor: active
                      ? "rgba(225, 29, 72, 0.24)"
                      : "rgba(245, 241, 234, 0.05)",
                    border: `1px solid ${active ? COLORS.amberWarm : COLORS.borderSubtle}`,
                    boxShadow: active ? "0 8px 24px rgba(225, 29, 72, 0.25)" : undefined,
                    fontFamily: FONTS.display,
                    fontSize: 22,
                    fontWeight: active ? 600 : 500,
                    color: active ? COLORS.textPrimary : COLORS.textSecondary,
                  }}
                >
                  {tone.label}
                </div>
              );
            })}
          </div>

          <div
            style={{
              padding: "24px 24px",
              borderRadius: 18,
              backgroundColor: "rgba(12, 10, 9, 0.8)",
              border: `1px solid ${COLORS.borderAccent}`,
              minHeight: 146,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 14,
            }}
          >
            <div
              style={{
                fontFamily: FONTS.display,
                fontSize: 29,
                fontWeight: 500,
                lineHeight: 1.38,
                color: COLORS.textPrimary,
              }}
            >
              “{currentTone.output}”
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontFamily: FONTS.display,
                fontSize: 18,
                color: COLORS.textMuted,
              }}
            >
              <span>Tone: {currentTone.label}</span>
              <span style={{ color: COLORS.amberWarm }}>Custom styles &amp; auto-app rules</span>
            </div>
          </div>
        </div>
      </div>
    </GlassCard>
  );

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <Cursor waypoints={cursorWaypoints} />

      <StageFrame layout={layout} durationInFrames={144}>
        {isWide ? (
          <div
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 64,
            }}
          >
            <div style={{ flex: "0 0 520px", display: "flex", flexDirection: "column", gap: 28 }}>
              <KineticText
                lines={["20 languages.", "Every script & tone."]}
                startFrame={4}
                fontSize={74}
                accentWord="tone."
                textAlign="left"
              />
              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 24,
                  color: COLORS.textSecondary,
                  lineHeight: 1.45,
                }}
              >
                Speak natural Hinglish, Hindi, Tamil, Marathi or English — and let Vaani shape the
                tone per app automatically.
              </div>
            </div>
            <div style={{ flex: 1, display: "flex", justifyContent: "flex-end" }}>{panel}</div>
          </div>
        ) : (
          <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: 36 }}>
            <KineticText
              lines={["20 languages.", "Every script & tone."]}
              startFrame={4}
              fontSize={70}
              accentWord="tone."
            />
            {panel}
          </div>
        )}
      </StageFrame>
    </div>
  );
};
