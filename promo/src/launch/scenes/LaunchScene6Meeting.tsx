import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FONTS, SPRINGS } from "../../theme";
import { IridescentOrb } from "../IridescentOrb";
import { LaunchBackdrop } from "../LaunchBackdrop";

const TRANSCRIPT = [
  { who: "Speaker 1 • hi-IN", orig: "हम शुक्रवार तक नया वर्ज़न लॉन्च कर देंगे।", trans: "We'll launch the new version by Friday.", tag: "Female voice", color: "#f472b6", at: 10 },
  { who: "Me • en-IN", orig: "Perfect — I'll send the release build tonight.", trans: "बिल्कुल — मैं आज रात रिलीज़ बिल्ड भेज दूँगा।", tag: "Outgoing", color: "#38bdf8", at: 58 },
  { who: "Speaker 2 • hi-IN", orig: "क्या टेस्टिंग पूरी हो गई है?", trans: "Has testing finished cleanly?", tag: "Male voice", color: "#fbbf24", at: 112 },
] as const;

export const LaunchScene6Meeting: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({ frame: Math.max(0, frame - 2), fps, config: SPRINGS.smooth });

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <LaunchBackdrop variant="sunset-horizon" />

      <div
        style={{
          position: "absolute",
          top: 62,
          left: 0,
          right: 0,
          textAlign: "center",
          fontFamily: FONTS.display,
          fontSize: 50,
          fontWeight: 600,
          letterSpacing: "-0.03em",
          color: "#ffffff",
        }}
      >
        Live meeting interpreter. <span style={{ color: "#f472b6" }}>Zero echo.</span>
      </div>

      {/* Split call viewport directly echoing the live interview scene */}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingTop: 32 }}>
        <div
          style={{
            width: 1520,
            height: 700,
            borderRadius: 34,
            padding: 32,
            background: "linear-gradient(180deg, rgba(16, 20, 34, 0.9) 0%, rgba(11, 14, 24, 0.96) 100%)",
            border: "1px solid rgba(255,255,255,0.12)",
            boxShadow: "0 42px 96px rgba(0,0,0,0.68)",
            display: "grid",
            gridTemplateColumns: "0.95fr 1.05fr",
            gap: 28,
            opacity: cardIn,
            transform: `translateY(${interpolate(cardIn, [0, 1], [32, 0])}px)`,
          }}
        >
          {/* Left: Stylized video call tile with pulsing live voice orb */}
          <div
            style={{
              position: "relative",
              borderRadius: 24,
              background: "linear-gradient(145deg, #1e2438 0%, #101423 65%, #1d1532 100%)",
              border: "1px solid rgba(255,255,255,0.08)",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {/* Top live badges */}
            <div style={{ position: "absolute", top: 20, left: 20, right: 20, display: "flex", justifyContent: "space-between" }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "7px 14px",
                  borderRadius: 999,
                  background: "rgba(239,68,68,0.2)",
                  border: "1px solid rgba(239,68,68,0.45)",
                  fontFamily: FONTS.display,
                  fontSize: 14,
                  fontWeight: 600,
                  color: "#fecaca",
                }}
              >
                <span style={{ width: 8, height: 8, borderRadius: 99, background: "#ef4444" }} />
                LIVE • 12:04
              </span>
              <span
                style={{
                  padding: "7px 14px",
                  borderRadius: 999,
                  background: "rgba(34,197,94,0.18)",
                  border: "1px solid rgba(34,197,94,0.4)",
                  fontFamily: FONTS.display,
                  fontSize: 14,
                  fontWeight: 600,
                  color: "#bbf7d0",
                }}
              >
                Echo Guard Active
              </span>
            </div>

            {/* Pulsing acoustic avatar orb */}
            <IridescentOrb size={240} enterFrame={4} energy={1.3} />

            {/* Bottom speaker bar */}
            <div
              style={{
                position: "absolute",
                bottom: 20,
                left: 20,
                right: 20,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "12px 18px",
                borderRadius: 16,
                background: "rgba(0,0,0,0.42)",
                backdropFilter: "blur(12px)",
              }}
            >
              <div>
                <div style={{ fontFamily: FONTS.display, fontSize: 18, fontWeight: 600, color: "#fff" }}>
                  Dual-Track Audio Active
                </div>
                <div style={{ fontFamily: FONTS.display, fontSize: 14, color: "rgba(248,250,252,0.62)" }}>
                  Auto male / female voice matching · WebSocket streaming
                </div>
              </div>
              <span style={{ fontFamily: FONTS.display, fontSize: 13, fontWeight: 700, color: "#fbbf24" }}>
                LOW LATENCY
              </span>
            </div>
          </div>

          {/* Right: Live streaming bilingual caption stream */}
          <div style={{ display: "flex", flexDirection: "column", gap: 16, justifyContent: "center", padding: "6px 8px" }}>
            <div style={{ fontFamily: FONTS.display, fontSize: 15, fontWeight: 700, letterSpacing: "0.08em", color: "rgba(248,250,252,0.48)" }}>
              LIVE CAPTIONS &amp; TWO-WAY VOICE
            </div>
            {TRANSCRIPT.map((row) => {
              const p = spring({ frame: Math.max(0, frame - row.at), fps, config: SPRINGS.snappy });
              if (frame < row.at - 2) return null;
              return (
                <div
                  key={row.who}
                  style={{
                    borderRadius: 20,
                    padding: "20px 24px",
                    background: "rgba(255,255,255,0.05)",
                    border: `1px solid ${row.color}55`,
                    opacity: p,
                    transform: `translateY(${interpolate(p, [0, 1], [18, 0])}px)`,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <span style={{ fontFamily: FONTS.display, fontSize: 15, fontWeight: 600, color: row.color }}>
                      {row.who}
                    </span>
                    <span style={{ fontFamily: FONTS.display, fontSize: 12, padding: "4px 10px", borderRadius: 99, background: "rgba(255,255,255,0.08)", color: "rgba(248,250,252,0.75)" }}>
                      {row.tag}
                    </span>
                  </div>
                  <div style={{ fontFamily: FONTS.devanagari, fontSize: 19, color: "rgba(248,250,252,0.58)" }}>
                    {row.orig}
                  </div>
                  <div style={{ fontFamily: FONTS.devanagari, fontSize: 25, fontWeight: 600, color: "#fff", marginTop: 4 }}>
                    {row.trans}
                  </div>
                </div>
              );
            })}
            <div style={{ marginTop: 4, fontFamily: FONTS.display, fontSize: 15, color: "rgba(248,250,252,0.45)" }}>
              Works with Zoom, Google Meet &amp; Teams — zero audio saved
            </div>
          </div>
        </div>
      </AbsoluteFill>

      {/* Subtle progress line bottom */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          height: 4,
          width: `${interpolate(frame, [0, duration], [0, 100], { extrapolateRight: "clamp" })}%`,
          background: "linear-gradient(90deg, #38bdf8, #a78bfa, #f472b6)",
        }}
      />
    </AbsoluteFill>
  );
};
