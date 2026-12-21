import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { GlassCard } from "../components/GlassCard";
import { KineticMorph } from "../components/KineticText";
import { LayoutMode, StageFrame } from "../components/StageFrame";
import { COLORS, EASINGS, FONTS, SPRINGS } from "../theme";

export type Scene5SamjhaoMeetingProps = {
  layout: LayoutMode;
};

const SAMJHAO_ANSWER =
  "Matlab: agar koi nuksaan hota hai, toh poori zimmedari aapki hogi — company ki nahi.";

/**
 * Scene 5 (16.0s - 20.8s · 144 frames): Signature Vaani tools.
 * First half showcases Samjhao (Alt+Q non-focusing Hinglish explainer);
 * Second half showcases Live Meeting Interpreter (Me + Others dual-track captions + Alt+M).
 */
export const Scene5SamjhaoMeeting: React.FC<Scene5SamjhaoMeetingProps> = ({ layout }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isWide = layout === "wide";
  const splitFrame = 72;

  const samjhaoOpacity =
    interpolate(frame, [0, 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
    (1 - interpolate(frame, [splitFrame - 6, splitFrame + 4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));

  const meetingOpacity = interpolate(frame, [splitFrame - 2, splitFrame + 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.smoothOut,
  });

  // Samjhao selection highlight sweep + card pop
  const highlightPct = interpolate(frame, [6, 20], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.unslop,
  });
  const samjhaoPop = spring({
    frame: Math.max(0, frame - 22),
    fps,
    config: SPRINGS.snappy,
  });
  const streamedChars = Math.floor(
    interpolate(frame, [26, 62], [0, SAMJHAO_ANSWER.length], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );

  // Meeting live stream timings
  const mt = Math.max(0, frame - splitFrame);
  const seg1Opacity = interpolate(mt, [6, 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const seg2Opacity = interpolate(mt, [24, 34], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const markBadge = spring({
    frame: Math.max(0, mt - 40),
    fps,
    config: SPRINGS.bouncy,
  });

  return (
    <StageFrame layout={layout} durationInFrames={144}>
      <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: isWide ? 34 : 38 }}>
        <KineticMorph
          linesA={["Confusing text?", "Select. Press Alt+Q."]}
          linesB={["Live meetings,", "interpreted cleanly."]}
          startFrame={2}
          morphFrame={splitFrame - 4}
          fontSize={isWide ? 66 : 64}
          accentWordA="Alt+Q."
          accentWordB="cleanly."
        />

        <div style={{ position: "relative", width: "100%", maxWidth: isWide ? 940 : 800, display: "grid" }}>
          {/* Sub-scene 5A: Samjhao floating card popping over dense selected legalese */}
          <div style={{ gridArea: "1 / 1", opacity: samjhaoOpacity }}>
            <GlassCard enterFrame={2} padding={28} initialRotateX={5} initialRotateY={-3}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 14,
                }}
              >
                <span
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 17,
                    fontWeight: 600,
                    color: COLORS.textMuted,
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                  }}
                >
                  Contract PDF · Selected Clause
                </span>
                <span
                  style={{
                    padding: "6px 14px",
                    borderRadius: 10,
                    backgroundColor: frame >= 20 ? "rgba(225, 29, 72, 0.25)" : "rgba(245, 241, 234, 0.08)",
                    border: `1px solid ${frame >= 20 ? COLORS.amberWarm : COLORS.borderSubtle}`,
                    fontFamily: FONTS.display,
                    fontSize: 18,
                    fontWeight: 600,
                    color: COLORS.textPrimary,
                  }}
                >
                  Alt + Q
                </span>
              </div>

              <div
                style={{
                  position: "relative",
                  padding: "16px 18px",
                  borderRadius: 14,
                  backgroundColor: "rgba(12, 10, 9, 0.65)",
                  fontFamily: FONTS.display,
                  fontSize: 22,
                  lineHeight: 1.48,
                  color: COLORS.textSecondary,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: `${highlightPct}%`,
                    background: "linear-gradient(90deg, rgba(225, 29, 72, 0.22), rgba(217, 119, 6, 0.16))",
                  }}
                />
                <span style={{ position: "relative" }}>
                  “Notwithstanding any indemnification covenants herein, the Licensee assumes full
                  consequential liability arising from third-party claims.”
                </span>
              </div>

              {/* Non-focusing Samjhao floating overlay popping out in Z-space */}
              <div
                style={{
                  marginTop: 18,
                  padding: "22px 24px",
                  borderRadius: 20,
                  background:
                    "linear-gradient(180deg, rgba(34, 21, 23, 0.96) 0%, rgba(16, 12, 12, 0.98) 100%)",
                  border: `1px solid ${COLORS.borderAccent}`,
                  boxShadow: "0 22px 54px rgba(0, 0, 0, 0.72), 0 0 36px rgba(225, 29, 72, 0.2)",
                  opacity: samjhaoPop,
                  transform: `translate3d(0, ${interpolate(samjhaoPop, [0, 1], [18, 0]).toFixed(1)}px, 0) scale(${interpolate(samjhaoPop, [0, 1], [0.95, 1]).toFixed(4)})`,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 14,
                    flexWrap: "wrap",
                    gap: 8,
                  }}
                >
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 10,
                      fontFamily: FONTS.display,
                      fontSize: 21,
                      fontWeight: 600,
                      color: COLORS.textPrimary,
                    }}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M12 3L14.3 9.2L20.5 11.5L14.3 13.8L12 20L9.7 13.8L3.5 11.5L9.7 9.2L12 3Z"
                        stroke={COLORS.crimson}
                        strokeWidth="1.9"
                        strokeLinejoin="round"
                      />
                    </svg>
                    Vaani Samjhao
                  </span>
                  <div style={{ display: "flex", gap: 6 }}>
                    {["Hinglish", "सरल हिंदी", "Simple", "ELI5"].map((mode, idx) => (
                      <span
                        key={mode}
                        style={{
                          padding: "4px 12px",
                          borderRadius: 999,
                          backgroundColor:
                            idx === 0 ? "rgba(245, 158, 11, 0.2)" : "rgba(245, 241, 234, 0.06)",
                          border: `1px solid ${idx === 0 ? COLORS.amberWarm : COLORS.borderSubtle}`,
                          fontFamily: idx === 1 ? FONTS.devanagari : FONTS.display,
                          fontSize: 15,
                          fontWeight: idx === 0 ? 600 : 500,
                          color: idx === 0 ? COLORS.amberWarm : COLORS.textMuted,
                        }}
                      >
                        {mode}
                      </span>
                    ))}
                  </div>
                </div>

                <div
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 26,
                    fontWeight: 500,
                    lineHeight: 1.4,
                    color: COLORS.textPrimary,
                  }}
                >
                  {SAMJHAO_ANSWER.slice(0, streamedChars)}
                </div>
              </div>
            </GlassCard>
          </div>

          {/* Sub-scene 5B: Live Meeting Interpreter dual-track overlay */}
          <div style={{ gridArea: "1 / 1", opacity: meetingOpacity }}>
            <GlassCard enterFrame={splitFrame} glowAccent padding={28} initialRotateX={4} initialRotateY={3}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 10,
                  paddingBottom: 16,
                  marginBottom: 18,
                  borderBottom: `1px solid ${COLORS.borderSubtle}`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {["Transcribe", "Interpret Captions", "Interpret + Voice"].map((mode, idx) => (
                    <span
                      key={mode}
                      style={{
                        padding: "6px 12px",
                        borderRadius: 999,
                        backgroundColor:
                          idx === 1 ? "rgba(225, 29, 72, 0.22)" : "rgba(245, 241, 234, 0.05)",
                        border: `1px solid ${idx === 1 ? COLORS.borderAccent : COLORS.borderSubtle}`,
                        fontFamily: FONTS.display,
                        fontSize: 15,
                        fontWeight: idx === 1 ? 600 : 500,
                        color: idx === 1 ? COLORS.textPrimary : COLORS.textMuted,
                      }}
                    >
                      {mode}
                    </span>
                  ))}
                </div>
                <span
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 16,
                    fontWeight: 600,
                    color: COLORS.amberWarm,
                  }}
                >
                  ● RAM-only
                </span>
              </div>

              {/* Others track */}
              <div
                style={{
                  padding: "16px 18px",
                  borderRadius: 16,
                  backgroundColor: "rgba(245, 158, 11, 0.08)",
                  border: "1px solid rgba(245, 158, 11, 0.25)",
                  marginBottom: 14,
                  opacity: seg1Opacity,
                  transform: `translate3d(0, ${interpolate(seg1Opacity, [0, 1], [10, 0]).toFixed(1)}px, 0)`,
                }}
              >
                <div
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 15,
                    fontWeight: 600,
                    color: COLORS.amberWarm,
                    marginBottom: 6,
                  }}
                >
                  OTHERS · SYSTEM LOOPBACK
                </div>
                <div style={{ fontFamily: FONTS.display, fontSize: 22, color: COLORS.textSecondary }}>
                  “Let&apos;s freeze the API schema before Friday&apos;s rollout.”
                </div>
                <div
                  style={{
                    marginTop: 6,
                    fontFamily: FONTS.devanagari,
                    fontSize: 24,
                    fontWeight: 600,
                    color: COLORS.textPrimary,
                  }}
                >
                  शुक्रवार के रोलआउट से पहले API स्कीमा फाइनल कर लेते हैं।
                </div>
              </div>

              {/* Me track + Alt+M Important Bookmark */}
              <div
                style={{
                  padding: "16px 18px",
                  borderRadius: 16,
                  backgroundColor: "rgba(225, 29, 72, 0.09)",
                  border: `1px solid ${COLORS.borderAccent}`,
                  opacity: seg2Opacity,
                  transform: `translate3d(0, ${interpolate(seg2Opacity, [0, 1], [10, 0]).toFixed(1)}px, 0)`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <div>
                  <div
                    style={{
                      fontFamily: FONTS.display,
                      fontSize: 15,
                      fontWeight: 600,
                      color: COLORS.crimson,
                      marginBottom: 4,
                    }}
                  >
                    ME · MICROPHONE
                  </div>
                  <div style={{ fontFamily: FONTS.display, fontSize: 22, color: COLORS.textPrimary }}>
                    “Agreed — I&apos;ll publish the changelog tonight.”
                  </div>
                </div>

                <span
                  style={{
                    flexShrink: 0,
                    padding: "7px 14px",
                    borderRadius: 999,
                    backgroundColor: "rgba(245, 158, 11, 0.2)",
                    border: "1px solid rgba(245, 158, 11, 0.45)",
                    fontFamily: FONTS.display,
                    fontSize: 16,
                    fontWeight: 600,
                    color: COLORS.amberWarm,
                    opacity: markBadge,
                    transform: `scale(${interpolate(markBadge, [0, 1], [0.85, 1]).toFixed(3)})`,
                  }}
                >
                  ★ Alt+M Key Point
                </span>
              </div>
            </GlassCard>
          </div>
        </div>
      </div>
    </StageFrame>
  );
};
