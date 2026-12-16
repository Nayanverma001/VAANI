import { useEffect, useRef, useState } from "react";
import type { ResolvedTheme } from "../design/theme.js";
import type { OrbVisualState } from "./VoiceOrb3D.js";
import ShapeWaves from "./react-bits/ShapeWaves.js";

interface ShapeWavesBannerProps {
  theme: ResolvedTheme;
  bgHex?: string;
  mutedHex?: string;
  accentHex?: string;
  accent2Hex?: string;
  state: OrbVisualState;
  audioLevel: number;
  lowPower?: boolean;
  introKey?: number;
  text?: string;
  fontFamily?: string;
  textSize?: number;
  textY?: number;
  ambient?: boolean;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0");
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function blendHex(hexA: string, hexB: string, t: number): string {
  const [ar, ag, ab] = parseHexRgb(hexA);
  const [br, bg, bb] = parseHexRgb(hexB);
  const clamped = Math.max(0, Math.min(1, t));
  return `#${[lerpChannel(ar, br, clamped), lerpChannel(ag, bg, clamped), lerpChannel(ab, bb, clamped)]
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")}`;
}

/**
 * Software 2D Canvas equivalent of ShapeWaves rendered seamlessly when WebGPU is unavailable
 * or while Low-power visuals is enabled.
 */
function ShapeWavesCanvasFallback({
  text,
  fontFamily,
  textSize,
  textY,
  color,
  hoverColor,
  backgroundColor,
  speed,
  lowPower,
  ambient,
}: {
  text: string;
  fontFamily: string;
  textSize: number;
  textY: number;
  color: string;
  hoverColor: string;
  backgroundColor: string;
  speed: number;
  lowPower: boolean;
  ambient: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const maskCanvas = document.createElement("canvas");
    const maskCtx = maskCanvas.getContext("2d", { willReadFrequently: true });

    let maskData: Uint8ClampedArray | null = null;
    let width = 1;
    let height = 1;
    let dpr = 1;
    let raf = 0;
    let last = 0;
    let time = 0;
    let maskCols = 1;
    let maskRows = 1;

    const pointer = { x: -9999, y: -9999, energy: 0 };
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const cellSize = 11;

    const buildMask = () => {
      maskCols = Math.max(1, Math.floor(width / cellSize));
      maskRows = Math.max(1, Math.floor(height / cellSize));
      maskCanvas.width = maskCols;
      maskCanvas.height = maskRows;
      if (!maskCtx) return;

      maskCtx.fillStyle = "#000";
      maskCtx.fillRect(0, 0, maskCols, maskRows);
      if (text.trim().length > 0) {
        const fontPx = Math.max(6, Math.round(maskRows * textSize));
        maskCtx.font = `400 ${fontPx}px ${fontFamily}`;
        maskCtx.textAlign = "center";
        maskCtx.textBaseline = "middle";
        maskCtx.fillStyle = "#fff";
        maskCtx.fillText(text, maskCols / 2, maskRows * textY);
      }
      maskData = maskCtx.getImageData(0, 0, maskCols, maskRows).data;
    };

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, width, height);

      const baseRgb = parseHexRgb(color);
      const splashRgb = parseHexRgb(hoverColor);
      const halfCell = cellSize * 0.5;
      const offsetX = (width - maskCols * cellSize) * 0.5;
      const offsetY = (height - maskRows * cellSize) * 0.5;

      for (let row = 0; row < maskRows; row++) {
        const ny = (row / Math.max(1, maskRows - 1)) * 2 - 1;
        const cy = offsetY + (row + 0.5) * cellSize;
        for (let col = 0; col < maskCols; col++) {
          const maskIdx = (row * maskCols + col) * 4;
          if (maskData && (maskData[maskIdx] ?? 0) > 128) continue;

          const nx = (col / Math.max(1, maskCols - 1)) * 2 - 1;
          const radial =
            Math.pow(Math.pow(Math.abs(nx), 2.5) + Math.pow(Math.abs(ny), 2.5), 1 / 2.5) /
            Math.pow(2, 1 / 2.5);
          const edgeAlpha = 1 - Math.min(1, Math.max(0, (radial - 0.72) / 0.28));
          if (edgeAlpha <= 0.03) continue;

          const cx = offsetX + (col + 0.5) * cellSize;
          const distToCursor = Math.hypot(cx - pointer.x, cy - pointer.y);
          const splash =
            pointer.energy > 0.01 && distToCursor < 92
              ? (1 - distToCursor / 92) * pointer.energy
              : 0;

          const wave =
            Math.sin(col * 0.22 + time * 1.45) * Math.cos(row * 0.28 - time * 1.05) +
            0.5 * Math.sin((col - row) * 0.17 + time * 0.9);
          const norm = Math.min(0.999, Math.max(0, wave * 0.35 + 0.5));
          const band = (Math.floor(norm * 3) + (splash > 0.35 ? 1 : 0)) % 3;

          const t = Math.min(1, splash * 1.15);
          const r = lerpChannel(baseRgb[0], splashRgb[0], t);
          const g = lerpChannel(baseRgb[1], splashRgb[1], t);
          const b = lerpChannel(baseRgb[2], splashRgb[2], t);
          const radius = halfCell * (ambient ? 0.56 : 0.7);
          const baseOpacity = ambient ? 0.36 : 0.62;

          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(edgeAlpha * (baseOpacity + t * (1 - baseOpacity))).toFixed(3)})`;
          ctx.beginPath();
          if (band === 0) {
            ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
          } else if (band === 1) {
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.moveTo(cx, cy - radius);
            ctx.lineTo(cx + radius, cy + radius);
            ctx.lineTo(cx - radius, cy + radius);
            ctx.closePath();
            ctx.fill();
          }
        }
      }
    };

    const tick = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      if (!lowPower && !reduce) {
        time += dt * speed;
      }
      pointer.energy *= Math.exp(-dt * 4);
      draw();
      if (!lowPower && !reduce && !document.hidden) {
        raf = requestAnimationFrame(tick);
      } else if (pointer.energy > 0.02) {
        raf = requestAnimationFrame(tick);
      }
    };

    const resize = () => {
      width = Math.max(1, container.clientWidth);
      height = Math.max(1, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      buildMask();
      draw();
    };

    const onPointerMove = (event: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (x >= 0 && y >= 0 && x <= rect.width && y <= rect.height) {
        pointer.x = x;
        pointer.y = y;
        pointer.energy = 1;
        if (!raf) raf = requestAnimationFrame(tick);
      }
    };

    const ro = new ResizeObserver(resize);
    ro.observe(container);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    let disposed = false;
    void document.fonts
      ?.load('400 32px "Eleven Twenty"')
      .then(() => {
        if (!disposed) {
          buildMask();
          draw();
        }
      })
      .catch(() => {});
    resize();
    if (!lowPower && !reduce) {
      raf = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, [text, fontFamily, textSize, textY, color, hoverColor, backgroundColor, speed, lowPower, ambient]);

  return (
    <div ref={containerRef} className="relative h-full w-full" style={{ backgroundColor }}>
      <canvas ref={canvasRef} className="block h-full w-full" aria-hidden="true" />
    </div>
  );
}

/**
 * Full-page Studio background wrapping React Bits WebGPU `<ShapeWaves />`,
 * calibrated for Deep Obsidian Carbon + Signal Crimson / Arctic Ice ripples.
 */
export function ShapeWavesBanner({
  theme,
  bgHex,
  mutedHex,
  accentHex,
  accent2Hex,
  state,
  audioLevel,
  lowPower = false,
  introKey = 0,
  text = "Vaani",
  fontFamily = '"Eleven Twenty", "Bricolage Grotesque", system-ui, sans-serif',
  textSize = 0.21,
  textY = 0.205,
  ambient = false,
}: ShapeWavesBannerProps) {
  const [webGpuFailed, setWebGpuFailed] = useState(
    () => typeof navigator === "undefined" || !("gpu" in navigator)
  );

  const isDark = theme === "dark";
  const backgroundColor = bgHex || (isDark ? "#0b1623" : "#eef3fa");
  const idleAccent = accentHex || (isDark ? "#0ea5e9" : "#2563eb");
  const activeAccent = accent2Hex || (isDark ? "#2dd4bf" : "#0d9488");
  const baseIdleGlyph = blendHex(
    mutedHex || (isDark ? "#7388a6" : "#64748b"),
    backgroundColor,
    isDark ? (ambient ? 0.48 : 0.2) : ambient ? 0.68 : 0.44,
  );
  const glyphColor =
    state === "listening"
      ? activeAccent
      : state === "processing"
        ? idleAccent
        : baseIdleGlyph;
  const splashColor = state === "listening" ? activeAccent : idleAccent;

  const waveSpeed =
    state === "listening"
      ? 1.9 + Math.min(1, audioLevel) * 1.4
      : state === "processing"
        ? 1.7
        : ambient
          ? 0.55
          : 0.9;

  if (webGpuFailed || lowPower) {
    return (
      <ShapeWavesCanvasFallback
        text={text}
        fontFamily={fontFamily}
        textSize={textSize}
        textY={textY}
        color={glyphColor}
        hoverColor={splashColor}
        backgroundColor={backgroundColor}
        speed={waveSpeed}
        lowPower={lowPower}
        ambient={ambient}
      />
    );
  }

  return (
    <ShapeWaves
      text={text}
      textY={textY}
      fontFamily={fontFamily}
      fontWeight={400}
      textSize={textSize}
      shapes="mixed"
      cellSize={10}
      dotSize={ambient ? 0.58 : 0.76}
      color={glyphColor}
      hoverColor={splashColor}
      backgroundColor={backgroundColor}
      speed={waveSpeed}
      scale={ambient ? 1.25 : 1.05}
      contrast={state === "listening" ? 1.2 : ambient ? 0.9 : 1}
      brightness={0.44}
      flow={state === "listening" ? 1.6 : 0}
      direction={15}
      fade={ambient ? 0.22 : 0.14}
      interactive={true}
      splashRadius={52}
      splashStrength={0.5}
      glow={isDark ? (state === "listening" ? 0.55 : ambient ? 0.14 : 0.28) : 0}
      intro={true}
      introDuration={0.95}
      introKey={introKey}
      paused={lowPower}
      onError={() => setWebGpuFailed(true)}
    />
  );
}
