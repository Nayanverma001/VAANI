import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { CaptionTrack } from "../components/CaptionTrack";
import { Cursor, CursorWaypoint } from "../components/Cursor";
import { FloatingPill } from "../components/FloatingPill";
import { GlassCard } from "../components/GlassCard";
import { KineticText } from "../components/KineticText";
import { LayoutMode, StageFrame } from "../components/StageFrame";
import { COLORS, EASINGS, FONTS } from "../theme";

export type Scene3DictationProps = {
  layout: LayoutMode;
};

const SPOKEN_HINDI = "कल सुबह दस बजे मीटिंग रखते हैं, लिंक शेयर कर देना।";
const TYPED_ENGLISH =
  "Let's schedule tomorrow's meeting at 10 AM, and please share the link.";

/**
 * Scene 3 (6.2s - 11.2s · 150 frames): System-wide dictation proof.
 * Simulated Obsidian mail/chat composer with curved cursor focus, live Hindi cue,
 * automatic formatted English typing at the cursor, and app-aware clipboard paste.
 */
export const Scene3Dictation: React.FC<Scene3DictationProps> = ({ layout }) => {
  const frame = useCurrentFrame();
  const isWide = layout === "wide";

  // Typewriter reveal starts cleanly after the cursor focuses the composer (~frame 34).
  const typedCount = Math.floor(
    interpolate(frame, [36, 114], [0, TYPED_ENGLISH.length], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: EASINGS.smoothOut,
    }),
  );
  const visibleText = TYPED_ENGLISH.slice(0, typedCount);
  const cursorBlink = Math.floor(frame / 12) % 2 === 0;
  const speakingActive = frame >= 18 && frame <= 110;

  const badgeOpacity = interpolate(frame, [114, 126], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.unslop,
  });

  const cursorPath: CursorWaypoint[] = isWide
    ? [
        { frame: 4, x: 1460, y: 780 },
        { frame: 20, x: 1185, y: 615, click: true },
        { frame: 96, x: 1320, y: 635 },
      ]
    : [
        { frame: 4, x: 760, y: 1260 },
        { frame: 20, x: 340, y: 1035, click: true },
        { frame: 96, x: 480, y: 1065 },
      ];

  const composerCard = (
    <GlassCard
      enterFrame={4}
      initialRotateX={7}
      initialRotateY={-5}
      targetRotateX={1.2}
      targetRotateY={0}
      glowAccent={speakingActive}
      padding={isWide ? 34 : 30}
      style={{ width: "100%", maxWidth: isWide ? 820 : 790 }}
    >
      {/* Window header + universal target app pills */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          paddingBottom: 18,
          marginBottom: 22,
          borderBottom: `1px solid ${COLORS.borderSubtle}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {["Gmail", "WhatsApp", "VS Code"].map((app, i) => (
            <span
              key={app}
              style={{
                padding: "6px 14px",
                borderRadius: 999,
                fontFamily: FONTS.display,
                fontSize: 18,
                fontWeight: i === 0 ? 600 : 500,
                backgroundColor: i === 0 ? "rgba(225, 29, 72, 0.18)" : "rgba(245, 241, 234, 0.05)",
                border: `1px solid ${i === 0 ? COLORS.borderAccent : COLORS.borderSubtle}`,
                color: i === 0 ? COLORS.textPrimary : COLORS.textMuted,
              }}
            >
              {app}
            </span>
          ))}
        </div>

        <span
          style={{
            padding: "6px 14px",
            borderRadius: 999,
            backgroundColor: "rgba(245, 158, 11, 0.12)",
            border: "1px solid rgba(245, 158, 11, 0.3)",
            fontFamily: FONTS.display,
            fontSize: 17,
            fontWeight: 500,
            color: COLORS.amberWarm,
          }}
        >
          हिन्दी → English
        </span>
      </div>

      {/* Live spoken cue box */}
      <div
        style={{
          padding: "14px 18px",
          borderRadius: 16,
          backgroundColor: "rgba(12, 10, 9, 0.65)",
          border: `1px solid ${COLORS.borderSubtle}`,
          marginBottom: 18,
        }}
      >
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 15,
            fontWeight: 600,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: COLORS.textMuted,
            marginBottom: 6,
          }}
        >
          Spoken (Hindi)
        </div>
        <div
          style={{
            fontFamily: FONTS.devanagari,
            fontSize: 25,
            fontWeight: 400,
            lineHeight: 1.4,
            color: COLORS.textSecondary,
          }}
        >
          “{SPOKEN_HINDI}”
        </div>
      </div>

      {/* Active text editor where Vaani pastes cleanly */}
      <div
        style={{
          minHeight: 168,
          padding: "20px 22px",
          borderRadius: 18,
          backgroundColor: "rgba(18, 15, 14, 0.9)",
          border: `1px solid ${speakingActive ? COLORS.borderAccent : COLORS.borderSubtle}`,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          gap: 16,
        }}
      >
        <div
          style={{
            fontFamily: FONTS.display,
            fontSize: 30,
            fontWeight: 500,
            lineHeight: 1.38,
            letterSpacing: "-0.015em",
            color: COLORS.textPrimary,
          }}
        >
          {visibleText}
          <span
            style={{
              display: "inline-block",
              width: 3,
              height: 30,
              marginLeft: 4,
              verticalAlign: "middle",
              backgroundColor: COLORS.crimson,
              opacity: cursorBlink || typedCount < TYPED_ENGLISH.length ? 1 : 0,
            }}
          />
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            opacity: badgeOpacity,
            transform: `translate3d(0, ${interpolate(badgeOpacity, [0, 1], [6, 0]).toFixed(1)}px, 0)`,
          }}
        >
          <span
            style={{
              fontFamily: FONTS.display,
              fontSize: 18,
              fontWeight: 600,
              color: COLORS.amberWarm,
            }}
          >
            ✓ Inserted at cursor
          </span>
          <span
            style={{
              fontFamily: FONTS.display,
              fontSize: 17,
              color: COLORS.textMuted,
            }}
          >
            Ctrl+Alt+Z undo · Silence chunking &gt;24s
          </span>
        </div>
      </div>
    </GlassCard>
  );

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <Cursor waypoints={cursorPath} />

      <StageFrame layout={layout} durationInFrames={150}>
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
            <div style={{ flex: "0 0 610px", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 36 }}>
              <KineticText
                lines={["Hindi in.", "Clean English out."]}
                startFrame={4}
                fontSize={70}
                accentWord="English"
                textAlign="left"
              />
              <FloatingPill
                enterFrame={10}
                listening={speakingActive}
                speechStartFrame={16}
                languageLabel="Hindi → EN"
                toneLabel="Polished"
              />
              <CaptionTrack
                accent="Any App"
                text="App-aware paste · Clipboard preserved"
                enterFrame={22}
              />
            </div>

            <div style={{ flex: 1, display: "flex", justifyContent: "flex-end" }}>
              {composerCard}
            </div>
          </div>
        ) : (
          <div
            style={{
              width: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 36,
            }}
          >
            <KineticText
              lines={["Hindi in.", "Clean English out."]}
              startFrame={4}
              fontSize={74}
              accentWord="English"
            />
            {composerCard}
            <FloatingPill
              enterFrame={12}
              listening={speakingActive}
              speechStartFrame={16}
              languageLabel="Hindi → EN"
              toneLabel="Polished"
            />
          </div>
        )}
      </StageFrame>
    </div>
  );
};
