import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FONTS, SPRINGS } from "../../theme";
import { Cursor } from "../../components/Cursor";
import { FloatingPill } from "../../components/FloatingPill";
import { KeyCap } from "../../components/KeyCap";
import { LaunchBackdrop } from "../LaunchBackdrop";

const SPOKEN = "Bhai kal 10 baje client review rakhte hain, slide deck ready hai.";
const TYPED = "Let's schedule the client review for 10 AM tomorrow — the slide deck is ready.";

export const LaunchScene3Dictation: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const pressStart = 24;
  const releaseAt = Math.round(duration * 0.56);
  const typeStart = releaseAt + 4;
  const typeEnd = Math.min(duration - 18, typeStart + 54);

  const cardIn = spring({ frame: Math.max(0, frame - 2), fps, config: SPRINGS.smooth });
  const typedChars = Math.floor(
    interpolate(frame, [typeStart, typeEnd], [0, TYPED.length], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );
  const spokenVisible = Math.floor(
    interpolate(frame, [pressStart + 6, releaseAt - 8], [0, SPOKEN.length], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );
  const isListening = frame >= pressStart && frame < releaseAt;
  const showCaret = Math.floor(frame / 10) % 2 === 0;

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <LaunchBackdrop variant="sunset-horizon" />

      {/* Top crisp label */}
      <div
        style={{
          position: "absolute",
          top: 66,
          left: 0,
          right: 0,
          textAlign: "center",
          fontFamily: FONTS.display,
          fontSize: 52,
          fontWeight: 600,
          letterSpacing: "-0.03em",
          color: "#f8fafc",
        }}
      >
        Hold <span style={{ color: "#fbbf24" }}>Right Alt</span>. Speak naturally.
      </div>

      {/* Main rounded glass app mock sitting over warm sunset horizon */}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingTop: 26 }}>
        <div
          style={{
            width: 1360,
            borderRadius: 34,
            padding: 44,
            background: "linear-gradient(180deg, rgba(16, 20, 34, 0.9) 0%, rgba(11, 14, 24, 0.94) 100%)",
            border: "1px solid rgba(255,255,255,0.12)",
            backdropFilter: "blur(24px)",
            boxShadow: "0 42px 96px rgba(0,0,0,0.68), inset 0 1px 0 rgba(255,255,255,0.1)",
            opacity: cardIn,
            transform: `perspective(1400px) translateY(${interpolate(cardIn, [0, 1], [34, 0])}px) rotateX(${interpolate(cardIn, [0, 1], [5, 0])}deg)`,
            display: "flex",
            flexDirection: "column",
            gap: 28,
          }}
        >
          {/* Fake app header dots */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ width: 12, height: 12, borderRadius: 99, background: "#ef4444" }} />
              <span style={{ width: 12, height: 12, borderRadius: 99, background: "#f59e0b" }} />
              <span style={{ width: 12, height: 12, borderRadius: 99, background: "#22c55e" }} />
              <span style={{ marginLeft: 14, fontFamily: FONTS.display, fontSize: 18, color: "rgba(248,250,252,0.58)" }}>
                Slack • #client-launch
              </span>
            </div>
            <span
              style={{
                fontFamily: FONTS.display,
                fontSize: 15,
                padding: "6px 14px",
                borderRadius: 999,
                background: isListening ? "rgba(244,63,94,0.2)" : "rgba(34,197,94,0.18)",
                color: isListening ? "#fda4af" : "#86efac",
                fontWeight: 600,
              }}
            >
              {isListening ? "Listening • Hinglish" : frame >= typeStart ? "Typed into Slack" : "Ready"}
            </span>
          </div>

          {/* Spoken waveform preview vs typed result */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "320px 1fr",
              gap: 32,
              alignItems: "center",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
              <KeyCap
                label="Right Alt"
                caption={isListening ? "HOLDING" : "RELEASE TO TYPE"}
                enterFrame={6}
                pressFrame={pressStart}
                releaseFrame={releaseAt}
                width={280}
                height={102}
              />
              <div style={{ fontFamily: FONTS.display, fontSize: 16, color: "rgba(248,250,252,0.54)", textAlign: "center" }}>
                Works in Slack, VS Code, Gmail, WhatsApp &amp; Docs
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {/* Live spoken Hinglish input */}
              <div
                style={{
                  borderRadius: 18,
                  padding: "18px 22px",
                  background: "rgba(255,255,255,0.04)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  minHeight: 74,
                }}
              >
                <div style={{ fontFamily: FONTS.display, fontSize: 13, color: "rgba(251,191,36,0.9)", fontWeight: 600, marginBottom: 6, letterSpacing: "0.06em" }}>
                  YOU SPOKE (HINGLISH)
                </div>
                <div style={{ fontFamily: FONTS.display, fontSize: 25, color: "rgba(248,250,252,0.72)", fontStyle: "italic" }}>
                  {spokenVisible > 0 ? `“${SPOKEN.slice(0, spokenVisible)}”` : "Waiting for your voice..."}
                </div>
              </div>

              {/* Crisp polished output typing straight into app */}
              <div
                style={{
                  borderRadius: 20,
                  padding: "22px 24px",
                  background: "rgba(59, 130, 246, 0.1)",
                  border: frame >= typeStart ? "1px solid rgba(96, 165, 250, 0.55)" : "1px solid rgba(255,255,255,0.08)",
                  minHeight: 112,
                  boxShadow: frame >= typeStart ? "0 0 38px rgba(59, 130, 246, 0.16)" : undefined,
                }}
              >
                <div style={{ fontFamily: FONTS.display, fontSize: 13, color: "#93c5fd", fontWeight: 600, marginBottom: 8, letterSpacing: "0.06em" }}>
                  CLEAN ENGLISH TYPED AT CURSOR
                </div>
                <div style={{ fontFamily: FONTS.display, fontSize: 31, color: "#ffffff", fontWeight: 500, lineHeight: 1.32 }}>
                  {TYPED.slice(0, typedChars)}
                  {frame >= typeStart && showCaret && (
                    <span style={{ display: "inline-block", width: 3, height: 30, background: "#fbbf24", marginLeft: 4, verticalAlign: "middle" }} />
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Floating Vaani capsule centered at bottom */}
          <div style={{ display: "flex", justifyContent: "center", paddingTop: 6 }}>
            <FloatingPill
              enterFrame={pressStart - 4}
              listening={isListening}
              speechStartFrame={pressStart}
              languageLabel="Hinglish → EN"
              toneLabel="Clean"
              scale={0.94}
            />
          </div>
        </div>
      </AbsoluteFill>

      <Cursor
        waypoints={[
          { frame: 10, x: 560, y: 690 },
          { frame: pressStart, x: 472, y: 505, click: true },
          { frame: releaseAt, x: 1090, y: 590, click: true },
          { frame: duration - 12, x: 1140, y: 600 },
        ]}
      />
    </AbsoluteFill>
  );
};
