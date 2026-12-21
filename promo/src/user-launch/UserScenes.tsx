import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { EASE, at, mix } from "../cinetic/motion";
import { AuroraBackdrop, GRAD_TEXT, GlassCard, HandPointer, MULTI_FONT, PinkCyanOrb, WordBlurLine } from "../aurora/shared";
import { FONTS } from "../theme";

/** Soft diagonal rim-light sweep across frosted glass or screenshot frames */
const RimSweep: React.FC<{ start: number; dur?: number }> = ({ start, dur = 26 }) => {
  const frame = useCurrentFrame();
  if (frame < start || frame > start + dur) return null;
  const p = at(frame, start, dur, EASE.smoothInOut);
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", borderRadius: "inherit", pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          top: "-25%",
          bottom: "-25%",
          left: `${mix(p, -45, 130)}%`,
          width: "30%",
          transform: "skewX(-22deg)",
          background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.28), transparent)",
          filter: "blur(8px)",
        }}
      />
    </div>
  );
};

/** Layered 3D floating screenshot frame with subtle zoom & rim-light */
const ShotFrame3D: React.FC<{
  src: string;
  label?: string;
  style?: React.CSSProperties;
  sweepAt?: number;
}> = ({ src, label, style, sweepAt }) => (
  <div
    style={{
      position: "relative",
      borderRadius: 22,
      overflow: "hidden",
      border: "1px solid rgba(255,255,255,0.22)",
      boxShadow: "0 40px 100px rgba(0,0,0,0.62), inset 0 1px 0 rgba(255,255,255,0.26)",
      background: "#070d1f",
      ...style,
    }}
  >
    <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
    {label && (
      <div
        style={{
          position: "absolute",
          left: 16,
          bottom: 16,
          padding: "7px 14px",
          borderRadius: 999,
          background: "rgba(5,10,26,0.78)",
          border: "1px solid rgba(255,255,255,0.2)",
          fontFamily: FONTS.display,
          fontSize: 15,
          fontWeight: 600,
          color: "#fff",
          backdropFilter: "blur(10px)",
        }}
      >
        {label}
      </div>
    )}
    {sweepAt !== undefined && <RimSweep start={sweepAt} dur={26} />}
  </div>
);

/* ── 01 HOOK (0–108f | 0.00–3.60s) ─────────────────────────────── */
export const U01Hook: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const exit = at(frame, duration - 14, 14, EASE.expoIn);
  const apps = [
    { icon: "logos/whatsapp.svg", label: "WhatsApp", x: -580, y: -240, rz: -16, ry: 22 },
    { icon: "logos/gmail.svg", label: "Gmail", x: 560, y: -210, rz: 14, ry: -24 },
    { icon: "logos/slack.svg", label: "Slack", x: -540, y: 245, rz: 11, ry: 18 },
    { icon: "logos/visual-studio-code.svg", label: "VS Code", x: 565, y: 230, rz: -12, ry: -20 },
  ];

  return (
    <AbsoluteFill style={{ overflow: "hidden", perspective: 1400 }}>
      <AuroraBackdrop waveRise={0.18} />
      {apps.map((a, i) => {
        const drift = Math.sin((frame + i * 24) / 22) * 18;
        const push = mix(exit, 1, 1.35);
        return (
          <GlassCard
            key={a.label}
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              width: 300,
              padding: "22px 26px",
              display: "flex",
              alignItems: "center",
              gap: 16,
              filter: `blur(${mix(exit, 5.5, 20).toFixed(1)}px)`,
              opacity: mix(exit, 0.52, 0),
              transform: `translate(-50%,-50%) translate3d(${(a.x * push).toFixed(0)}px, ${(a.y * push + drift).toFixed(0)}px, -140px) rotateY(${(a.ry + frame * 0.14).toFixed(1)}deg) rotateZ(${a.rz}deg)`,
            }}
          >
            <Img src={staticFile(a.icon)} style={{ width: 38, height: 38 }} />
            <span style={{ fontFamily: FONTS.display, fontSize: 28, fontWeight: 600, color: "#fff" }}>{a.label}</span>
          </GlassCard>
        );
      })}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: 1 - exit, gap: 10 }}>
        <WordBlurLine words={["Typing?"]} size={118} startFrame={4} stagger={4} />
        <WordBlurLine words={["Bro...", "2026", "mein", "bhi?"]} gradientWord="2026" size={82} startFrame={26} stagger={5} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ── 02 RELIEF (108–156f | 3.60–5.20s) ──────────────────────────── */
export const U02Relief: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const rise = at(frame, 0, 28, EASE.expoOut);
  const exit = at(frame, duration - 12, 12, EASE.expoIn);
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AuroraBackdrop waveRise={rise} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: 1 - exit, transform: `scale(${mix(exit, 1, 1.08).toFixed(3)})` }}>
        <WordBlurLine words={["Ab", "sab", "kuch", "effortless."]} gradientWord="effortless." size={94} startFrame={2} stagger={4} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ── 03 MEET VAANI — LIGHT CONTRAST BEAT DROP (156–234f) ────────── */
export const U03Meet: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const orbIn = at(frame, 0, 22, EASE.expoOut);
  const exit = at(frame, duration - 12, 12, EASE.expoIn);
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AuroraBackdrop light />
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          gap: 26,
          opacity: 1 - exit,
          transform: `scale(${mix(exit, 1, 0.94).toFixed(3)})`,
        }}
      >
        <div style={{ transform: `scale(${mix(orbIn, 0.35, 1).toFixed(3)})`, opacity: orbIn }}>
          <PinkCyanOrb size={156} energy={0.95} />
        </div>
        <WordBlurLine words={["Meet", "Vaani."]} gradientWord="Vaani." color="#0f172a" size={102} startFrame={6} stagger={5} />
        <div style={{ fontFamily: MULTI_FONT, fontSize: 38, fontWeight: 700, color: "#475569", marginTop: -12, opacity: at(frame, 14, 14) }}>
          वाणी
        </div>
        <WordBlurLine words={["Aapki", "awaaz,", "kahin", "bhi", "type."]} color="#1e293b" size={44} startFrame={22} stagger={4} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ── 04 SETUP (234–264f | 7.80–8.80s) ───────────────────────────── */
export const U04Setup: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const p = at(frame, 0, 20, EASE.expoOut);
  const exit = at(frame, duration - 8, 8, EASE.expoIn);
  return (
    <AbsoluteFill style={{ overflow: "hidden", perspective: 1500 }}>
      <AuroraBackdrop waveRise={1} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: 1 - exit }}>
        <ShotFrame3D
          src="captures/user/s11-lightfall.jpg"
          style={{
            width: 1120,
            height: 630,
            opacity: mix(p, 0, 0.55),
            transform: `scale(${mix(p, 0.86, 1.04).toFixed(3)}) rotateX(${mix(p, 16, 4).toFixed(1)}deg)`,
            filter: `blur(${mix(p, 8, 2).toFixed(1)}px)`,
          }}
          sweepAt={2}
        />
        <div style={{ position: "absolute" }}>
          <WordBlurLine words={["Chalo,", "dikhata", "hoon."]} gradientWord="dikhata" size={88} startFrame={1} stagger={3} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ── 05 HOLD ALT & TYPE (264–438f | 8.80–14.60s) ────────────────── */
const GMAIL_LINE = "Client ko bol dena ki proposal Friday tak ready ho jayega.";
export const U05HoldAlt: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const pressAt = 12;
  const releaseAt = 68;
  const pressed = frame >= pressAt && frame < releaseAt;
  const clicking = frame >= pressAt && frame < pressAt + 10;
  const curMove = at(frame, 0, 12, EASE.expoOut);
  const curToMail = at(frame, releaseAt, 20, EASE.expoOut);
  const curX = frame < releaseAt ? mix(curMove, 1600, 955) : mix(curToMail, 955, 1180);
  const curY = frame < releaseAt ? mix(curMove, 880, 290) : mix(curToMail, 290, 500);

  const typedLen = Math.round(at(frame, 64, 54, EASE.smoothInOut) * GMAIL_LINE.length);
  const waIn = at(frame, 92, 18, EASE.expoOut);
  const vsIn = at(frame, 112, 18, EASE.expoOut);
  const enterTilt = at(frame, 0, 22, EASE.expoOut);
  const exit = at(frame, duration - 12, 12, EASE.expoIn);
  const ripple = at(frame, pressAt, 20, EASE.expoOut);

  return (
    <AbsoluteFill style={{ overflow: "hidden", perspective: 1600 }}>
      <AuroraBackdrop waveRise={1} />
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "grid",
          gridTemplateColumns: "0.72fr 1.28fr",
          alignItems: "center",
          padding: "0 88px",
          gap: 38,
          opacity: 1 - exit,
          transform: `translateX(${mix(exit, 0, -120)}px)`,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 12 }}>
          <WordBlurLine words={["Alt", "dabao."]} gradientWord="Alt" size={86} startFrame={0} stagger={4} />
          <WordBlurLine words={["Bolo.", "Ho", "gaya."]} size={72} startFrame={10} stagger={4} />
          <div style={{ fontFamily: FONTS.display, fontSize: 22, color: "rgba(255,255,255,0.72)", marginTop: 8, opacity: at(frame, 20, 14) }}>
            Jahan cursor, wahin Vaani.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 20,
            transform: `rotateY(${mix(enterTilt, 20, -6).toFixed(1)}deg) rotateX(${mix(enterTilt, 12, 3).toFixed(1)}deg)`,
          }}
        >
          <GlassCard style={{ padding: "22px 30px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <RimSweep start={pressAt} dur={24} />
            <div style={{ position: "relative" }}>
              <div
                style={{
                  padding: "16px 46px",
                  borderRadius: 18,
                  background: pressed ? "linear-gradient(135deg, #f472b6, #22d3ee)" : "rgba(255,255,255,0.1)",
                  border: "1.5px solid rgba(255,255,255,0.34)",
                  fontFamily: FONTS.display,
                  fontSize: 30,
                  fontWeight: 700,
                  color: pressed ? "#050a1a" : "#fff",
                  boxShadow: pressed ? "0 0 46px rgba(34,211,238,0.68)" : "0 8px 0 rgba(0,0,0,0.4)",
                  transform: `translateY(${pressed ? 4 : 0}px)`,
                }}
              >
                Alt
              </div>
              {frame >= pressAt && frame < pressAt + 20 && (
                <div style={{ position: "absolute", inset: -mix(ripple, 0, 26), borderRadius: 24, border: "2px solid #22d3ee", opacity: 1 - ripple }} />
              )}
            </div>
            {pressed ? (
              <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "10px 24px", borderRadius: 999, background: "rgba(255,255,255,0.12)", border: "1.5px solid rgba(45,212,191,0.7)" }}>
                <PinkCyanOrb size={32} energy={1.4} />
                <div style={{ display: "flex", alignItems: "center", gap: 5, height: 32 }}>
                  {Array.from({ length: 16 }).map((_, i) => (
                    <span key={i} style={{ width: 4, height: 8 + Math.abs(Math.sin(frame / 3 + i * 0.6)) * 24, borderRadius: 99, background: i % 2 ? "#22d3ee" : "#f472b6" }} />
                  ))}
                </div>
              </div>
            ) : (
              <PinkCyanOrb size={54} energy={0.35} />
            )}
          </GlassCard>

          <GlassCard style={{ padding: "24px 30px", minHeight: 146 }}>
            <RimSweep start={64} dur={26} />
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
              <Img src={staticFile("logos/gmail.svg")} style={{ width: 22, height: 22 }} />
              <span style={{ fontFamily: FONTS.display, fontSize: 16, fontWeight: 600, color: "rgba(255,255,255,0.8)" }}>Gmail</span>
            </div>
            <div style={{ fontFamily: FONTS.display, fontSize: 28, fontWeight: 500, color: "#fff", lineHeight: 1.4 }}>
              {GMAIL_LINE.slice(0, typedLen)}
              <span style={{ display: "inline-block", width: 3, height: 28, background: "#22d3ee", marginLeft: 4, verticalAlign: "middle" }} />
            </div>
          </GlassCard>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <GlassCard style={{ padding: "16px 22px", display: "flex", alignItems: "center", gap: 12, opacity: waIn, transform: `translateX(${mix(waIn, -60, 0)}px)` }}>
              <Img src={staticFile("logos/whatsapp.svg")} style={{ width: 24, height: 24 }} />
              <span style={{ fontFamily: FONTS.display, fontSize: 19, color: "#fff" }}>WhatsApp · Ready</span>
            </GlassCard>
            <GlassCard style={{ padding: "16px 22px", display: "flex", alignItems: "center", gap: 12, opacity: vsIn, transform: `translateX(${mix(vsIn, 60, 0)}px)` }}>
              <Img src={staticFile("logos/visual-studio-code.svg")} style={{ width: 24, height: 24 }} />
              <span style={{ fontFamily: FONTS.display, fontSize: 19, color: "#fff" }}>VS Code · Ready</span>
            </GlassCard>
          </div>
        </div>
      </div>
      <HandPointer x={curX} y={curY} clicking={clicking} opacity={frame < 130 ? 1 : 0} />
    </AbsoluteFill>
  );
};

/* ── 06 20 LANGUAGES (438–753f | 14.60–25.10s) ──────────────────── */
const LANG_BEATS = [
  { tag: "REDDIT", chip: "日本語 → English", sample: "This architecture handles low-latency streaming cleanly." },
  { tag: "YOUTUBE", chip: "한국어 → Hinglish", sample: "Bhai is workflow se editing 3x fast ho jaati hai." },
  { tag: "CLIENT", chip: "Français → English", sample: "Please share the updated launch deck before Friday." },
];
const WALL = [
  "日本語", "한국어", "Français", "हिन्दी", "मराठी", "English", "தமிழ்", "বাংলা",
  "తెలుగు", "Español", "Deutsch", "ಕನ್ನಡ", "ગુજરાતી", "Italiano", "Português", "ਪੰਜਾਬੀ",
  "മലയാളം", "العربية", "中文", "Hinglish",
];

export const U06Languages: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const wallAt = 215;
  const showWall = frame >= wallAt;
  const idx = Math.min(2, Math.floor(frame / 72));
  const lf = frame - idx * 72;
  const beat = LANG_BEATS[idx]!;
  const wallP = at(frame, wallAt, 26, EASE.expoOut);
  const typedLen = Math.round(at(lf, 8, 42, EASE.smoothInOut) * beat.sample.length);
  const exit = at(frame, duration - 12, 12, EASE.expoIn);

  return (
    <AbsoluteFill style={{ overflow: "hidden", perspective: 1600 }}>
      <AuroraBackdrop waveRise={1} hue="violet" />
      {!showWall ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "grid",
            gridTemplateColumns: "0.85fr 1.15fr",
            alignItems: "center",
            padding: "0 86px",
            gap: 44,
            opacity: 1 - exit,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 18 }}>
            <WordBlurLine words={["Samjho", "bhi."]} size={76} startFrame={2} stagger={4} />
            <WordBlurLine words={["Reply", "bhi", "karo."]} gradientWord="Reply" size={76} startFrame={12} stagger={4} />
            <ShotFrame3D
              src="captures/user/s10-shapewaves.jpg"
              label="20+ Built-in Languages"
              style={{ width: 520, height: 292, marginTop: 12, transform: "rotateY(10deg) rotateX(4deg)" }}
              sweepAt={24}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <GlassCard
              style={{
                padding: "30px 36px",
                border: "1.5px solid rgba(45,212,191,0.65)",
                transform: `rotateX(${lf < 12 ? mix(lf / 12, -70, 0) : 0}deg) scale(${mix(at(lf, 0, 12), 0.94, 1).toFixed(3)})`,
                filter: lf < 9 ? `blur(${mix(lf / 9, 7, 0).toFixed(1)}px)` : undefined,
              }}
            >
              <div style={{ fontFamily: FONTS.display, fontSize: 14, letterSpacing: "0.14em", fontWeight: 700, color: "#5eead4", marginBottom: 8 }}>
                {beat.tag}
              </div>
              <div style={{ fontFamily: MULTI_FONT, fontSize: 42, fontWeight: 700, ...GRAD_TEXT }}>{beat.chip}</div>
              <div style={{ fontFamily: MULTI_FONT, fontSize: 28, color: "#fff", marginTop: 14, lineHeight: 1.4 }}>
                {beat.sample.slice(0, typedLen)}
                <span style={{ display: "inline-block", width: 3, height: 26, background: "#22d3ee", marginLeft: 4, verticalAlign: "middle" }} />
              </div>
            </GlassCard>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {LANG_BEATS.map((item, i) => {
                const active = i === idx;
                return (
                  <div
                    key={item.tag}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      padding: "15px 26px",
                      borderRadius: 999,
                      background: active ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.06)",
                      border: active ? "1.5px solid rgba(244,114,182,0.7)" : "1px solid rgba(255,255,255,0.12)",
                      fontFamily: MULTI_FONT,
                      fontSize: 22,
                      color: "#fff",
                      transform: `translateX(${active ? -12 : 0}px)`,
                    }}
                  >
                    <span>{item.chip}</span>
                    <span style={{ opacity: 0.65, fontSize: 16 }}>{item.tag}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: 1 - exit }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "20px 36px", maxWidth: 1480, opacity: wallP * 0.34, transform: `scale(${mix(wallP, 1.12, 0.98).toFixed(3)})` }}>
            {WALL.map((w) => (
              <span key={w} style={{ fontFamily: MULTI_FONT, fontSize: 48, color: "#fff" }}>{w}</span>
            ))}
          </div>
          <div style={{ position: "absolute", display: "flex", flexDirection: "column", alignItems: "center", opacity: wallP, transform: `scale(${mix(wallP, 0.88, 1)})` }}>
            <div style={{ fontFamily: FONTS.display, fontSize: 118, fontWeight: 800, letterSpacing: "-0.04em" }}>
              <span style={GRAD_TEXT}>20</span> <span style={{ color: "#fff" }}>languages.</span>
            </div>
            <div style={{ fontFamily: FONTS.display, fontSize: 38, color: "rgba(255,255,255,0.82)", marginTop: 4 }}>Ek hi awaaz.</div>
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

/* ── 07 AUTO-CORRECT, POLISH & PROMPTS (753–984f | 25.10–32.80s) ─ */
export const U07Polish: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const enter = at(frame, 0, 22, EASE.expoOut);
  const fixed = frame >= 88;
  const exit = at(frame, duration - 12, 12, EASE.expoIn);
  return (
    <AbsoluteFill style={{ overflow: "hidden", perspective: 1600 }}>
      <AuroraBackdrop waveRise={1} hue="amber" />
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "grid",
          gridTemplateColumns: "0.95fr 1.05fr",
          alignItems: "center",
          padding: "0 86px",
          gap: 44,
          opacity: 1 - exit,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 22, alignItems: "flex-start" }}>
          <WordBlurLine words={["Fix.", "Auto-correct."]} gradientWord="Auto-correct." size={66} startFrame={2} stagger={4} />
          <WordBlurLine words={["Polish", "everything."]} size={64} startFrame={14} stagger={4} />

          <GlassCard style={{ width: "100%", padding: "26px 30px", border: fixed ? "1.5px solid rgba(94,234,212,0.75)" : "1px solid rgba(255,255,255,0.18)" }}>
            <RimSweep start={84} dur={24} />
            <div style={{ fontFamily: FONTS.display, fontSize: 13, letterSpacing: "0.14em", fontWeight: 700, color: fixed ? "#5eead4" : "#fb7185", marginBottom: 10 }}>
              {fixed ? "✓ POLISHED & READY" : "RAW / BROKEN ENGLISH"}
            </div>
            <div style={{ fontFamily: FONTS.display, fontSize: 28, fontWeight: 500, color: "#fff", lineHeight: 1.45 }}>
              {fixed
                ? "Please send the detailed proposal block by Friday — let me know if you need any updates."
                : "pls send propasal bock friday dont forget thankyou"}
            </div>
          </GlassCard>

          <div style={{ display: "flex", gap: 12 }}>
            {["Email", "Message", "AI Prompt", "Auto-Fix"].map((tag, i) => (
              <div
                key={tag}
                style={{
                  padding: "10px 20px",
                  borderRadius: 999,
                  background: i === 3 ? "linear-gradient(135deg, rgba(244,114,182,0.32), rgba(34,211,238,0.32))" : "rgba(255,255,255,0.08)",
                  border: "1px solid rgba(255,255,255,0.18)",
                  fontFamily: FONTS.display,
                  fontSize: 17,
                  color: "#fff",
                  opacity: at(frame, 22 + i * 6, 14),
                }}
              >
                {tag}
              </div>
            ))}
          </div>
        </div>

        <div style={{ position: "relative", height: 590, transformStyle: "preserve-3d" }}>
          <ShotFrame3D
            src="captures/user/s01-routing.jpg"
            label="Live Autocorrect + Engine Routing"
            style={{
              position: "absolute",
              width: 680,
              height: 382,
              left: 0,
              top: 20,
              transform: `rotateY(${mix(enter, -20, -10).toFixed(1)}deg) rotateX(5deg) translateY(${Math.sin(frame / 28) * 6}px)`,
            }}
            sweepAt={16}
          />
          <ShotFrame3D
            src="captures/user/s06-styles.jpg"
            label="Styles & Per-App Rules"
            style={{
              position: "absolute",
              width: 580,
              height: 326,
              right: -12,
              bottom: 0,
              transform: `rotateY(${mix(enter, 18, -6).toFixed(1)}deg) rotateX(4deg) translateZ(36px) translateY(${Math.cos(frame / 26) * 6}px)`,
              opacity: at(frame, 30, 20, EASE.expoOut),
            }}
            sweepAt={112}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ── 08 CLARITY / SAMJHAO (984–1122f | 32.80–37.40s) ────────────── */
export const U08Clarity: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const enter = at(frame, 0, 20, EASE.expoOut);
  const pop = at(frame, 44, 18, EASE.expoOut);
  const exit = at(frame, duration - 12, 12, EASE.expoIn);
  return (
    <AbsoluteFill style={{ overflow: "hidden", perspective: 1600 }}>
      <AuroraBackdrop waveRise={1} hue="teal" />
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "grid",
          gridTemplateColumns: "0.85fr 1.15fr",
          alignItems: "center",
          padding: "0 86px",
          gap: 44,
          opacity: 1 - exit,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 18 }}>
          <div style={{ padding: "8px 18px", borderRadius: 999, background: "rgba(34,211,238,0.16)", border: "1px solid rgba(34,211,238,0.5)", fontFamily: FONTS.display, fontSize: 16, fontWeight: 700, color: "#67e8f9" }}>
            Ctrl + Shift + E
          </div>
          <WordBlurLine words={["Select", "karo."]} size={72} startFrame={2} stagger={4} />
          <WordBlurLine words={["Samjhao", "dabao."]} gradientWord="Samjhao" size={72} startFrame={14} stagger={4} />
          <GlassCard style={{ padding: "20px 26px", width: "100%", opacity: pop, transform: `translateY(${mix(pop, 26, 0)}px)` }}>
            <div style={{ fontFamily: FONTS.display, fontSize: 13, letterSpacing: "0.12em", color: "#5eead4", fontWeight: 700, marginBottom: 6 }}>
              SIMPLE HINGLISH
            </div>
            <div style={{ fontFamily: FONTS.display, fontSize: 23, color: "#fff", lineHeight: 1.45 }}>
              &ldquo;Iska seedha matlab hai — bina kisi complex jargon ke, bas 2 line mein clear!&rdquo;
            </div>
          </GlassCard>
        </div>

        <ShotFrame3D
          src="captures/user/s05-clarity.jpg"
          label="Clarity Explain · Ctrl+Shift+E"
          style={{
            width: 820,
            height: 462,
            transform: `rotateY(${mix(enter, 20, -8).toFixed(1)}deg) rotateX(${mix(enter, 10, 3).toFixed(1)}deg) scale(${mix(enter, 0.92, 1.02).toFixed(3)})`,
          }}
          sweepAt={38}
        />
      </div>
    </AbsoluteFill>
  );
};

/* ── 09 MEETING INTERPRETER (1122–1266f | 37.40–42.20s) ─────────── */
export const U09Meeting: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const enter = at(frame, 0, 20, EASE.expoOut);
  const exit = at(frame, duration - 12, 12, EASE.expoIn);
  return (
    <AbsoluteFill style={{ overflow: "hidden", perspective: 1600 }}>
      <AuroraBackdrop waveRise={1} hue="violet" />
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "grid",
          gridTemplateColumns: "0.9fr 1.1fr",
          alignItems: "center",
          padding: "0 86px",
          gap: 44,
          opacity: 1 - exit,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 18 }}>
          <WordBlurLine words={["Meeting", "mein", "ho?"]} size={72} startFrame={2} stagger={4} />
          <WordBlurLine words={["Vaani", "sun", "rahi", "hai."]} gradientWord="Vaani" size={64} startFrame={12} stagger={4} />
          <GlassCard style={{ padding: "22px 28px", width: "100%", display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <PinkCyanOrb size={38} energy={1.2} />
              <div style={{ display: "flex", alignItems: "center", gap: 5, height: 34 }}>
                {Array.from({ length: 24 }).map((_, i) => (
                  <span key={i} style={{ width: 4, height: 7 + Math.abs(Math.sin(frame / 3.2 + i * 0.5)) * 27, borderRadius: 99, background: i % 2 ? "#22d3ee" : "#f472b6" }} />
                ))}
              </div>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <span style={{ padding: "6px 14px", borderRadius: 999, background: "rgba(94,234,212,0.18)", fontFamily: FONTS.display, fontSize: 15, color: "#5eead4" }}>Highlights ready</span>
              <span style={{ padding: "6px 14px", borderRadius: 999, background: "rgba(244,114,182,0.18)", fontFamily: FONTS.display, fontSize: 15, color: "#f9a8d4" }}>Live translate</span>
            </div>
          </GlassCard>
        </div>

        <div style={{ position: "relative", height: 520, transformStyle: "preserve-3d" }}>
          <ShotFrame3D
            src="captures/user/s04-privacy.jpg"
            label="Meeting Interpreter · RAM-only"
            style={{
              position: "absolute",
              width: 720,
              height: 405,
              left: 0,
              top: 10,
              transform: `rotateY(${mix(enter, -18, -9).toFixed(1)}deg) rotateX(4deg)`,
            }}
            sweepAt={24}
          />
          <ShotFrame3D
            src="captures/user/s08-glyph-orb.jpg"
            label="Glyph Orb Studio"
            style={{
              position: "absolute",
              width: 460,
              height: 258,
              right: -10,
              bottom: 0,
              opacity: at(frame, 36, 18, EASE.expoOut),
              transform: `rotateY(-6deg) translateZ(32px)`,
            }}
            sweepAt={52}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ── 10 CLOSE & END CARD (1266–1485f | 42.20–49.50s) ────────────── */
const REEL_SHOTS = [
  "captures/user/s09-aurora.jpg",
  "captures/user/s07-studio-f40.jpg",
  "captures/user/s03-appearance.jpg",
  "captures/user/s02-fonts-orbs.jpg",
];

export const U10Close: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  // 0..76f: Orbiting glyphs + rapid 4-shot dark B-roll + "Typing band. Bolna shuru."
  // 76..219f: Clean iconic end card (Vaani · वाणी + Download for Windows)
  const isEnd = frame >= 76;
  const endP = at(frame, 76, 22, EASE.expoOut);
  const fadeOut = at(frame, duration - 12, 12, EASE.expoIn);
  const reelIdx = Math.min(REEL_SHOTS.length - 1, Math.floor(frame / 18));
  const glyphs = ["अ", "日", "É", "ந", "한", "A"];

  return (
    <AbsoluteFill style={{ overflow: "hidden", opacity: 1 - fadeOut * 0.25 }}>
      <AuroraBackdrop waveRise={1} hue={isEnd ? "amber" : "teal"} />

      {!isEnd ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
          {/* Background dark studio B-roll flashes */}
          <ShotFrame3D
            src={REEL_SHOTS[reelIdx]!}
            style={{
              position: "absolute",
              width: 1180,
              height: 664,
              opacity: 0.34,
              filter: "blur(3px)",
              transform: `scale(${(1.0 + (frame % 18) * 0.004).toFixed(3)})`,
            }}
          />
          {/* Orbiting script glyphs */}
          <div style={{ position: "relative", width: 420, height: 420, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <PinkCyanOrb size={132} energy={0.9} />
            {glyphs.map((g, i) => {
              const ang = (i / glyphs.length) * Math.PI * 2 + frame * 0.045;
              const rx = Math.cos(ang) * 185;
              const ry = Math.sin(ang) * 112;
              return (
                <div
                  key={g}
                  style={{
                    position: "absolute",
                    fontFamily: MULTI_FONT,
                    fontSize: 42,
                    fontWeight: 700,
                    color: "#fff",
                    textShadow: "0 0 24px rgba(34,211,238,0.65)",
                    transform: `translate(${rx.toFixed(0)}px, ${ry.toFixed(0)}px)`,
                  }}
                >
                  {g}
                </div>
              );
            })}
          </div>
          <div style={{ position: "absolute", bottom: 96, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
            <WordBlurLine words={["Typing", "band.", "Bolna", "shuru."]} gradientWord="Bolna" size={74} startFrame={2} stagger={4} />
          </div>
        </AbsoluteFill>
      ) : (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 22, opacity: endP, transform: `scale(${mix(endP, 0.92, 1).toFixed(3)})` }}>
          <PinkCyanOrb size={124} energy={0.45} />
          <div style={{ fontFamily: FONTS.display, fontSize: 108, fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1 }}>
            <span style={GRAD_TEXT}>Vaani</span>
          </div>
          <div style={{ fontFamily: MULTI_FONT, fontSize: 40, fontWeight: 700, color: "rgba(255,255,255,0.82)", marginTop: -8 }}>
            वाणी
          </div>
          <div style={{ fontFamily: FONTS.display, fontSize: 32, color: "rgba(255,255,255,0.88)", marginTop: 6 }}>
            Speak any language. Type any language.
          </div>
          <div
            style={{
              marginTop: 18,
              padding: "16px 42px",
              borderRadius: 999,
              background: "linear-gradient(135deg, #f472b6, #22d3ee)",
              fontFamily: FONTS.display,
              fontSize: 24,
              fontWeight: 700,
              color: "#050a1a",
              boxShadow: "0 0 48px rgba(34,211,238,0.45)",
            }}
          >
            Download for Windows
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
