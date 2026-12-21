import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { EASE, at, mix } from "../cinetic/motion";
import { AuroraBackdrop, GlassCard, HandPointer, PinkCyanOrb, WordBlurLine } from "./shared";
import { FONTS } from "../theme";

const LINE = "Client call is moved to 4 PM tomorrow — deck is updated and ready.";

const Sweep: React.FC<{ start: number; dur?: number }> = ({ start, dur = 26 }) => {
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
          left: `${mix(p, -40, 130)}%`,
          width: "28%",
          transform: "skewX(-22deg)",
          background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.28), transparent)",
          filter: "blur(8px)",
        }}
      />
    </div>
  );
};

export const A05HoldAlt: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();

  // Tight 2–2.5s motion beats across 300f (10s):
  // 0..42: pointer travels directly onto Alt key center (x=965, y=310)
  // 42..126: Alt pressed & held -> orb stretches into waveform pill
  // 126..206: Gmail zooms subtly & real sentence types in smooth waves (zero placeholder!)
  // 206..252: WhatsApp tilts in from left-bottom
  // 252..300: VS Code tilts in + exit drift
  const moveToAlt = at(frame, 6, 36, EASE.expoOut);
  const pressAt = 42;
  const releaseAt = 122;
  const pressed = frame >= pressAt && frame < releaseAt;
  const isClicking = frame >= pressAt && frame < pressAt + 12;
  const moveToGmail = at(frame, releaseAt, 26, EASE.expoOut);

  const curX = frame < releaseAt ? mix(moveToAlt, 1680, 965) : mix(moveToGmail, 965, 1180);
  const curY = frame < releaseAt ? mix(moveToAlt, 940, 310) : mix(moveToGmail, 310, 520);
  const showCursor = frame < 208;

  const typedP = at(frame, 126, 72, EASE.smoothInOut);
  const typedCount = Math.round(typedP * LINE.length);

  const enterTilt = at(frame, 0, 26, EASE.expoOut);
  const waIn = at(frame, 200, 22, EASE.expoOut);
  const vsIn = at(frame, 232, 22, EASE.expoOut);
  const exit = at(frame, duration - 16, 16, EASE.expoIn);

  const rippleP = at(frame, pressAt, 24, EASE.expoOut);
  const waveScale = pressed ? 1 + Math.sin(frame / 4) * 0.04 : 1;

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
          transform: `translateX(${mix(exit, 0, -140)}px)`,
        }}
      >
        {/* Left copy */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 16 }}>
          <WordBlurLine words={["Hold", "Alt."]} size={84} startFrame={2} stagger={4} />
          <WordBlurLine words={["Just", "speak."]} gradientWord="speak." size={84} startFrame={12} stagger={4} />
          <div style={{ fontFamily: FONTS.display, fontSize: 22, color: "rgba(255,255,255,0.68)", opacity: at(frame, 20, 14) }}>
            WhatsApp • Gmail • VS Code • Anywhere
          </div>
        </div>

        {/* Right 3D interactive glass stack (18-22° entry tilt + parallax + rim sweeps) */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 20,
            transformStyle: "preserve-3d",
            transform: `rotateY(${mix(enterTilt, 22, -6).toFixed(1)}deg) rotateX(${mix(enterTilt, 14, 3).toFixed(1)}deg) scale(${mix(enterTilt, 0.9, 1).toFixed(3)})`,
            filter: enterTilt < 0.98 ? `blur(${mix(enterTilt, 10, 0).toFixed(1)}px)` : undefined,
          }}
        >
          {/* Alt Keycap + Voice-Reactive Stretched Waveform Pill */}
          <GlassCard style={{ padding: "24px 32px", display: "flex", alignItems: "center", justifyContent: "space-between", transform: `scale(${waveScale.toFixed(3)})` }}>
            <Sweep start={pressAt} dur={26} />
            <div style={{ position: "relative" }}>
              <div
                style={{
                  padding: "18px 46px",
                  borderRadius: 18,
                  background: pressed ? "linear-gradient(135deg, #f472b6, #22d3ee)" : "rgba(255,255,255,0.1)",
                  border: "1.5px solid rgba(255,255,255,0.34)",
                  fontFamily: FONTS.display,
                  fontSize: 30,
                  fontWeight: 700,
                  color: pressed ? "#050a1a" : "#fff",
                  boxShadow: pressed ? "0 0 46px rgba(34,211,238,0.65)" : "0 8px 0 rgba(0,0,0,0.4)",
                  transform: `translateY(${pressed ? 5 : 0}px)`,
                }}
              >
                Alt
              </div>
              {frame >= pressAt && frame < pressAt + 24 && (
                <div
                  style={{
                    position: "absolute",
                    inset: -mix(rippleP, 0, 28),
                    borderRadius: 24,
                    border: "2px solid rgba(34,211,238,0.8)",
                    opacity: 1 - rippleP,
                    pointerEvents: "none",
                  }}
                />
              )}
            </div>

            {pressed ? (
              <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "10px 26px", borderRadius: 999, background: "rgba(255,255,255,0.12)", border: "1.5px solid rgba(45,212,191,0.7)" }}>
                <PinkCyanOrb size={34} energy={1.45} />
                <div style={{ display: "flex", alignItems: "center", gap: 5, height: 34 }}>
                  {Array.from({ length: 18 }).map((_, i) => (
                    <span key={i} style={{ width: 4, height: 8 + Math.abs(Math.sin(frame / 3.5 + i * 0.55)) * 26, borderRadius: 99, background: i % 2 ? "#22d3ee" : "#f472b6" }} />
                  ))}
                </div>
              </div>
            ) : (
              <PinkCyanOrb size={58} energy={0.35} />
            )}
          </GlassCard>

          {/* Gmail Compose card — NO placeholder text! Real typed sentence lands smoothly */}
          <GlassCard style={{ padding: "26px 32px", minHeight: 152, transform: `translateZ(${typedP > 0 ? 22 : 0}px)` }}>
            <Sweep start={126} dur={30} />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Img src={staticFile("logos/gmail.svg")} style={{ width: 22, height: 22 }} />
                <span style={{ fontFamily: FONTS.display, fontSize: 16, fontWeight: 600, color: "rgba(255,255,255,0.8)" }}>Gmail</span>
              </div>
              {typedCount === LINE.length && (
                <span style={{ fontFamily: FONTS.display, fontSize: 13, fontWeight: 700, color: "#5eead4" }}>✓ Sent to cursor</span>
              )}
            </div>
            <div style={{ fontFamily: FONTS.display, fontSize: 28, fontWeight: 500, color: "#fff", lineHeight: 1.42, minHeight: 78 }}>
              {LINE.slice(0, typedCount)}
              <span style={{ display: "inline-block", width: 3, height: 28, background: frame % 20 < 12 || typedCount > 0 ? "#22d3ee" : "transparent", marginLeft: 4, verticalAlign: "middle" }} />
            </div>
          </GlassCard>

          {/* Staggered 3D tilt-in app confirmations */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18 }}>
            <GlassCard style={{ padding: "18px 22px", display: "flex", alignItems: "center", gap: 12, opacity: waIn, transform: `translate3d(${mix(waIn, -90, 0)}px, 0, 0) rotateY(${mix(waIn, 20, 0).toFixed(1)}deg)` }}>
              <Sweep start={204} dur={22} />
              <Img src={staticFile("logos/whatsapp.svg")} style={{ width: 24, height: 24 }} />
              <span style={{ fontFamily: FONTS.display, fontSize: 19, color: "#fff" }}>WhatsApp · Ready</span>
            </GlassCard>
            <GlassCard style={{ padding: "18px 22px", display: "flex", alignItems: "center", gap: 12, opacity: vsIn, transform: `translate3d(${mix(vsIn, 90, 0)}px, 0, 0) rotateY(${mix(vsIn, -20, 0).toFixed(1)}deg)` }}>
              <Sweep start={236} dur={22} />
              <Img src={staticFile("logos/visual-studio-code.svg")} style={{ width: 24, height: 24 }} />
              <span style={{ fontFamily: FONTS.display, fontSize: 19, color: "#fff" }}>VS Code · Ready</span>
            </GlassCard>
          </div>
        </div>
      </div>

      <HandPointer x={curX} y={curY} clicking={isClicking} opacity={showCursor ? 1 : 0} />
    </AbsoluteFill>
  );
};
