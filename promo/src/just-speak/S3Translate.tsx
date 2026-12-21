import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { EASE, at, logScale, mix } from "../cinetic/motion";
import { AMBER, AmberPulseOrb, BG_DEEP, FilmCaption, LightSweep, MULTI_FONT, RimCard } from "./shared";
import { FONTS } from "../theme";

const PAIRS = [
  { chip: "JA → EN", spoken: "「明日の朝、プロトタイプを確認しましょう。」", out: "Let's review the prototype tomorrow morning." },
  { chip: "FR → HI", spoken: "« On envoie la version finale demain matin. »", out: "कल सुबह तक अंतिम ड्राफ्ट भेज देंगे।" },
  { chip: "MR → EN", spoken: "“रिलीझ बिल्ड टेस्ट करून तयार आहे.”", out: "The release build is tested and ready." },
] as const;

const WALL = [
  "日本語", "Français", "हिन्दी", "मराठी", "English", "தமிழ்", "বাংলা", "తెలుగు",
  "Español", "Deutsch", "ಕನ್ನಡ", "ગુજરાતી", "한국어", "Italiano", "Português", "ਪੰਜਾਬੀ",
  "മലയാളം", "ไทย", "Tiếng Việt", "Bahasa",
];

/**
 * Act 3 — Feature 2: Instant translation (0:16–0:28 / 720f @ 60fps)
 * WhatsApp slides in from right -> dial-flip language chip (JA→EN, FR→HI, MR→EN)
 * with optical blur -> pulls back to soft flag-free 20-language wall.
 */
export const S3Translate: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();

  const enterP = at(frame, 0, 34, EASE.expoOut);
  const wallStart = Math.round(duration * 0.72);
  const showWall = frame >= wallStart;
  const wallP = at(frame, wallStart, 42, EASE.expoOut);

  const pairSeg = wallStart / 3;
  const pairIdx = Math.min(2, Math.floor(frame / pairSeg));
  const localF = frame - pairIdx * pairSeg;
  const P = PAIRS[pairIdx]!;

  const flipBlur = localF < 12 ? mix(localF / 12, 10, 0) : 0;
  const typeCount = Math.round(at(localF, 24, 90, EASE.smoothInOut) * P.out.length);
  const camZoom = logScale(0.96, 1.04, at(frame, 0, duration, EASE.smoothInOut));

  return (
    <AbsoluteFill style={{ background: BG_DEEP, overflow: "hidden" }}>
      <Img
        src={staticFile("captures/user/s09-aurora.jpg")}
        style={{
          position: "absolute",
          width: "110%",
          height: "110%",
          left: "-5%",
          top: "-5%",
          objectFit: "cover",
          opacity: 0.24,
          filter: "blur(24px)",
          transform: `scale(${camZoom.toFixed(4)})`,
        }}
      />

      {!showWall ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
          <RimCard
            active
            style={{
              width: 1220,
              borderRadius: 30,
              padding: "36px 46px 48px",
              opacity: enterP,
              transform: `translate3d(${mix(enterP, 260, 0)}px, 0, 0) scale(${mix(enterP, 0.94, 1)})`,
            }}
          >
            <LightSweep start={10} dur={48} opacity={0.18} />

            {/* Top WhatsApp bar + Dial-flip language chip */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 22, borderBottom: "1px solid rgba(255,255,255,0.09)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <Img src={staticFile("logos/whatsapp.svg")} style={{ width: 26, height: 26 }} />
                <span style={{ fontFamily: FONTS.display, fontSize: 19, fontWeight: 600, color: "#fff" }}>
                  WhatsApp
                </span>
              </div>

              {/* Rotating dial-flip chip */}
              <div
                style={{
                  padding: "9px 22px",
                  borderRadius: 999,
                  background: "rgba(245,158,11,0.18)",
                  border: "1.5px solid rgba(251,191,36,0.68)",
                  fontFamily: FONTS.display,
                  fontSize: 18,
                  fontWeight: 700,
                  color: "#fef3c7",
                  letterSpacing: "0.06em",
                  filter: flipBlur > 0.2 ? `blur(${flipBlur.toFixed(1)}px)` : undefined,
                  transform: `rotateX(${localF < 12 ? mix(localF / 12, -85, 0) : 0}deg)`,
                }}
              >
                {P.chip}
              </div>
            </div>

            {/* Split-motion: Spoken original left | Orb | Output lands at cursor */}
            <div style={{ display: "grid", gridTemplateColumns: "0.88fr 150px 1.12fr", gap: 26, alignItems: "center", paddingTop: 34 }}>
              <div style={{ padding: "22px 24px", borderRadius: 20, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.09)" }}>
                <div style={{ fontFamily: FONTS.display, fontSize: 13, fontWeight: 700, letterSpacing: "0.1em", color: "rgba(255,255,255,0.48)", marginBottom: 10 }}>
                  SPOKEN
                </div>
                <div style={{ fontFamily: MULTI_FONT, fontSize: 27, color: "rgba(255,255,255,0.88)", lineHeight: 1.45, filter: flipBlur > 0.2 ? `blur(${flipBlur.toFixed(1)}px)` : undefined }}>
                  {P.spoken}
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "center" }}>
                <AmberPulseOrb size={120} energy={0.95} />
              </div>

              <div style={{ padding: "22px 26px", borderRadius: 20, background: "rgba(245,158,11,0.08)", border: "1px solid rgba(251,191,36,0.34)", minHeight: 120 }}>
                <div style={{ fontFamily: FONTS.display, fontSize: 13, fontWeight: 700, letterSpacing: "0.1em", color: AMBER, marginBottom: 10 }}>
                  TYPED AT CURSOR
                </div>
                <div style={{ fontFamily: MULTI_FONT, fontSize: 31, fontWeight: 600, color: "#fff", lineHeight: 1.4 }}>
                  {P.out.slice(0, typeCount)}
                  <span style={{ display: "inline-block", width: 3, height: 30, background: AMBER, marginLeft: 4, verticalAlign: "middle" }} />
                </div>
              </div>
            </div>
          </RimCard>

          <FilmCaption text="Speak in one language. Type in another." opacity={enterP} />
        </AbsoluteFill>
      ) : (
        /* Flag-free soft wall of 20 language names */
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: "24px 40px",
              maxWidth: 1460,
              opacity: wallP * 0.34,
              transform: `scale(${mix(wallP, 1.08, 0.98).toFixed(3)})`,
            }}
          >
            {WALL.map((w) => (
              <span
                key={w}
                style={{
                  fontFamily: MULTI_FONT,
                  fontSize: 48,
                  fontWeight: 500,
                  color: "#ffffff",
                  letterSpacing: "-0.02em",
                }}
              >
                {w}
              </span>
            ))}
          </div>
          <div
            style={{
              position: "absolute",
              fontFamily: FONTS.display,
              fontSize: 112,
              fontWeight: 700,
              letterSpacing: "-0.045em",
              color: "#ffffff",
              textShadow: "0 20px 80px rgba(0,0,0,0.95)",
              opacity: wallP,
              transform: `scale(${mix(wallP, 0.9, 1)})`,
            }}
          >
            <span style={{ color: AMBER }}>20</span> languages.
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
