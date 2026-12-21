import { DEFAULT_APP_SETTINGS, type BackgroundStyle, type FontStyle } from "@flow/core";
import { getFontDisplayFamily, useResolvedAppearance } from "../design/theme.js";
import type { OrbVisualState } from "./VoiceOrb3D.js";
import { ShapeWavesBanner } from "./ShapeWavesBanner.js";
import Galaxy from "./react-bits/Galaxy.js";
import GradientASCII from "./react-bits/GradientASCII.js";
import Lightfall from "./react-bits/Lightfall.js";
import SoftAurora from "./react-bits/SoftAurora.js";

interface BackgroundStageProps {
  backgroundStyle: BackgroundStyle;
  fontStyle?: FontStyle;
  state: OrbVisualState;
  audioLevel: number;
  lowPower?: boolean;
  isHome: boolean;
  customBackgroundUrl?: string;
  customBackgroundBlur?: number;
  customBackgroundDim?: number;
}

/**
 * Theme-aware multi-shader background engine hosting React Bits WebGPU / WebGL2 scenes
 * cleanly behind all Vaani views with seamless fallback in low-power or minimal modes.
 */
export function BackgroundStage({
  backgroundStyle,
  fontStyle = DEFAULT_APP_SETTINGS.fontStyle,
  state,
  audioLevel,
  lowPower = false,
  isHome,
  customBackgroundUrl,
  customBackgroundBlur = 0,
  customBackgroundDim = 0.2,
}: BackgroundStageProps) {
  const appearance = useResolvedAppearance();
  const isDark = appearance.base === "dark";
  const { meta, accentColor, accentLight, accent2 } = appearance;
  const speedScale = state === "listening" ? 1.6 + audioLevel * 1.1 : isHome ? 1 : 0.65;
  const heroFontFamily = getFontDisplayFamily(fontStyle);

  if (backgroundStyle === "custom" && customBackgroundUrl) {
    return (
      <div className="relative h-full w-full overflow-hidden" style={{ backgroundColor: meta.bgHex }}>
        <img
          src={customBackgroundUrl}
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover"
          style={{
            filter: customBackgroundBlur > 0 ? `blur(${customBackgroundBlur}px)` : undefined,
            transform: customBackgroundBlur > 0 ? "scale(1.06)" : undefined,
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundColor: isDark
              ? `rgba(7, 10, 18, ${customBackgroundDim})`
              : `rgba(255, 255, 255, ${customBackgroundDim})`,
          }}
        />
      </div>
    );
  }

  if (backgroundStyle === "shape-waves") {
    return (
      <ShapeWavesBanner
        theme={appearance.base}
        bgHex={meta.bgHex}
        mutedHex={meta.mutedHex}
        accentHex={accentColor}
        accent2Hex={accent2}
        state={state}
        audioLevel={audioLevel}
        lowPower={lowPower}
        text={isHome ? "Vaani" : ""}
        fontFamily={heroFontFamily}
        textY={0.205}
        textSize={0.21}
        ambient={!isHome}
      />
    );
  }

  if (backgroundStyle === "minimal" || (lowPower && backgroundStyle !== "gradient-ascii")) {
    return (
      <div
        className="relative h-full w-full"
        style={{
          background: `radial-gradient(circle at 52% 24%, color-mix(in srgb, ${accentColor} ${
            isDark ? "16%" : "11%"
          }, ${meta.bgHex}) 0%, ${meta.bgHex} 66%)`,
        }}
      />
    );
  }

  if (backgroundStyle === "soft-aurora") {
    return (
      <div className="relative h-full w-full" style={{ backgroundColor: meta.bgHex }}>
        <SoftAurora
          speed={lowPower ? 0 : 0.65 * speedScale}
          scale={1.35}
          brightness={isDark ? (isHome ? 1.1 : 0.72) : isHome ? 1.06 : 0.76}
          color1={state === "listening" ? accent2 : accentColor}
          color2={state === "listening" ? accentLight : accent2}
          lightMode={!isDark}
          opacity={isHome ? 0.96 : 0.68}
          enableMouseInteraction={true}
          mouseInfluence={0.32}
          className="h-full w-full"
        />
      </div>
    );
  }

  if (backgroundStyle === "lightfall") {
    return (
      <div className="relative h-full w-full" style={{ backgroundColor: meta.bgHex }}>
        <Lightfall
          colors={[accentColor, accentLight, accent2]}
          backgroundColor={meta.bgHex}
          speed={0.85 * speedScale}
          streakCount={10}
          density={0.95}
          glow={0.78}
          bloom={isDark ? 0.4 : 0.2}
          lightMode={!isDark}
          mouseInteraction={true}
          mouseStrength={0.45}
          paused={lowPower}
          opacity={isHome ? 0.78 : 0.5}
          className="h-full w-full"
        />
      </div>
    );
  }

  if (backgroundStyle === "galaxy") {
    return (
      <div className="relative h-full w-full" style={{ backgroundColor: meta.bgHex }}>
        <Galaxy
          starColors={[accentColor, accentLight, accent2, meta.textHex]}
          backgroundColor={meta.bgHex}
          density={isHome ? 1.15 : 0.85}
          starSpeed={0.55 * speedScale}
          speed={0.75 * speedScale}
          glowIntensity={isDark ? 0.42 : 0.25}
          twinkleIntensity={0.45}
          mouseInteraction={true}
          mouseRepulsion={true}
          repulsionStrength={1.6}
          lightMode={!isDark}
          disableAnimation={lowPower}
          transparent={false}
          opacity={isHome ? 0.95 : 0.64}
          className="h-full w-full"
        />
      </div>
    );
  }

  // "gradient-ascii": glowing banded ASCII eclipse sphere (Glyph Orb visual equivalent)
  return (
    <div className="relative h-full w-full" style={{ backgroundColor: meta.bgHex }}>
      <GradientASCII
        shape="eclipse"
        colors={[accentColor, accent2, accentLight]}
        cellSize={13}
        density={0.95}
        glyphOpacity={isHome ? 0.85 : 0.52}
        glow={isDark ? 0.45 : 0.2}
        speed={lowPower ? 0 : 0.5 * speedScale}
        intro={false}
        lightMode={!isDark}
        mouseInteraction={true}
        scrambleRadius={0.14}
        clickEffect="wave"
        fontFamily='"JetBrains Mono", monospace'
        className="h-full w-full"
        style={{ backgroundColor: meta.bgHex }}
      />
    </div>
  );
}
