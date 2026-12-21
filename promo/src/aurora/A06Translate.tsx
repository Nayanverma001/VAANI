import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { EASE, at, mix } from "../cinetic/motion";
import { AuroraBackdrop, GRAD_TEXT, GlassCard, MULTI_FONT, WordBlurLine } from "./shared";
import { FONTS } from "../theme";

const PAIRS = [
  { chip: "日本語 → English", sample: "Tomorrow at 10 AM." },
  { chip: "Français → हिन्दी", sample: "कल सुबह मिलते हैं।" },
  { chip: "मराठी → English", sample: "Release build is ready." },
] as const;

const WALL = [
  "日本語", "Français", "हिन्दी", "मराठी", "English", "தமிழ்", "বাংলা", "తెలుగు",
  "Español", "Deutsch", "ಕನ್ನಡ", "ગુજરાતી", "한국어", "Italiano", "Português", "ਪੰਜਾਬੀ",
  "മലയാളം", "ไทย", "Tiếng Việt", "Bahasa",
];

export const A06Translate: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  // New motion beat every ~2.3s (70f per language -> 210f -> 20-language wall 210..300f)
  const wallAt = 210;
  const showWall = frame >= wallAt;
  const idx = Math.min(2, Math.floor(frame / 70));
  const lf = frame - idx * 70;
  const P = PAIRS[idx]!;
  const wallP = at(frame, wallAt, 26, EASE.expoOut);
  const enterTilt = at(frame, 0, 22, EASE.expoOut);
  const exit = at(frame, duration - 14, 14, EASE.expoIn);
  const typedLen = Math.round(at(lf, 10, 40, EASE.smoothInOut) * P.sample.length);

  return (
    <AbsoluteFill style={{ overflow: "hidden", perspective: 1600 }}>
      <AuroraBackdrop waveRise={1} />

      {!showWall ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "grid",
            gridTemplateColumns: "0.85fr 1.15fr",
            alignItems: "center",
            padding: "0 92px",
            gap: 44,
            opacity: 1 - exit,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 14 }}>
            <WordBlurLine words={["Speak", "one", "language."]} size={76} startFrame={2} stagger={4} />
            <WordBlurLine words={["Type", "another."]} gradientWord="another." size={76} startFrame={12} stagger={4} />
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 18,
              transform: `rotateY(${mix(enterTilt, -20, 4).toFixed(1)}deg) rotateX(${mix(enterTilt, 12, 2).toFixed(1)}deg)`,
            }}
          >
            {/* Rotating dial-flip active chip with optical blur & rim-light sweep */}
            <GlassCard
              style={{
                padding: "28px 34px",
                border: "1.5px solid rgba(45,212,191,0.62)",
                transform: `rotateX(${lf < 14 ? mix(lf / 14, -75, 0) : 0}deg) scale(${mix(at(lf, 0, 14), 0.94, 1).toFixed(3)})`,
                filter: lf < 10 ? `blur(${mix(lf / 10, 8, 0).toFixed(1)}px)` : undefined,
              }}
            >
              <div style={{ fontFamily: MULTI_FONT, fontSize: 40, fontWeight: 700, ...GRAD_TEXT }}>{P.chip}</div>
              <div style={{ fontFamily: MULTI_FONT, fontSize: 30, color: "#fff", marginTop: 12 }}>
                {P.sample.slice(0, typedLen)}
                <span style={{ display: "inline-block", width: 3, height: 26, background: "#22d3ee", marginLeft: 4, verticalAlign: "middle" }} />
              </div>
            </GlassCard>

            {/* Cascading language pills with parallax stagger */}
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {PAIRS.map((item, i) => {
                const p = at(frame, 6 + i * 7, 18, EASE.expoOut);
                const active = i === idx;
                return (
                  <div
                    key={item.chip}
                    style={{
                      padding: "16px 28px",
                      borderRadius: 999,
                      background: active ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.06)",
                      border: active ? "1.5px solid rgba(244,114,182,0.68)" : "1px solid rgba(255,255,255,0.12)",
                      fontFamily: MULTI_FONT,
                      fontSize: 23,
                      color: "#fff",
                      opacity: p,
                      transform: `translate3d(${active ? -14 : 0}px, ${mix(p, 26, 0)}px, 0) scale(${active ? 1.03 : 0.97})`,
                    }}
                  >
                    {item.chip}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: 1 - exit }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "22px 36px", maxWidth: 1460, opacity: wallP * 0.36, transform: `scale(${mix(wallP, 1.12, 0.98).toFixed(3)})` }}>
            {WALL.map((w) => (
              <span key={w} style={{ fontFamily: MULTI_FONT, fontSize: 48, color: "#fff" }}>{w}</span>
            ))}
          </div>
          <div style={{ position: "absolute", fontFamily: FONTS.display, fontSize: 118, fontWeight: 800, letterSpacing: "-0.04em", opacity: wallP, transform: `scale(${mix(wallP, 0.88, 1)})` }}>
            <span style={GRAD_TEXT}>20</span> <span style={{ color: "#fff" }}>languages.</span>
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
