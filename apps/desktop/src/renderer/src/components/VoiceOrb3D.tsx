import { Component, useEffect, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { Mic } from "lucide-react";
import type { OrbStyle } from "@flow/core";
import type { PillStatus } from "../../../shared/ipc.js";
import { SPRING_SMOOTH, UNSLOP_EASE } from "../design/motion.js";
import { useResolvedAppearance } from "../design/theme.js";
import { FogSphereOrb } from "./orbs/FogSphereOrb.js";
import { WireframeBallOrb } from "./orbs/WireframeBallOrb.js";
import Orb from "./react-bits/Orb.js";
import { StatusMark } from "./react-bits/StatusMark.js";

export type OrbVisualState = PillStatus;
export type OrbBackdrop = "bg" | "surface" | "surface-2";

interface VoiceOrb3DProps {
  state: OrbVisualState;
  audioLevel: number;
  orbStyle?: OrbStyle;
  lowPower?: boolean;
  onClick?: () => void;
  size?: number;
  backdrop?: OrbBackdrop;
}

const ORB_PALETTE: Record<
  "light" | "dark",
  Record<
    OrbVisualState,
    {
      colors: [string, string, string];
      speed: number;
      wobble: number;
      glow: number;
      bleed: number;
      highlight: number;
      trail: number;
    }
  >
> = {
  dark: {
    idle: {
      colors: ["#F43F5E", "#E4E4E7", "#121218"],
      speed: 0.65,
      wobble: 0.75,
      glow: 1.05,
      bleed: 0.82,
      highlight: 0.9,
      trail: 0.9,
    },
    listening: {
      colors: ["#38BDF8", "#BAE6FD", "#081C26"],
      speed: 1.5,
      wobble: 1.15,
      glow: 1.25,
      bleed: 1.15,
      highlight: 1.2,
      trail: 1.3,
    },
    processing: {
      colors: ["#FB7185", "#FAFAFA", "#1C1216"],
      speed: 2.2,
      wobble: 0.95,
      glow: 1.15,
      bleed: 1.0,
      highlight: 1.35,
      trail: 1.5,
    },
    done: {
      colors: ["#E4E4E7", "#F43F5E", "#121218"],
      speed: 0.9,
      wobble: 0.4,
      glow: 1.1,
      bleed: 0.85,
      highlight: 1.0,
      trail: 0.9,
    },
    error: {
      colors: ["#F59E0B", "#FDE68A", "#261A08"],
      speed: 1.3,
      wobble: 1.1,
      glow: 1.1,
      bleed: 0.95,
      highlight: 1.1,
      trail: 1.1,
    },
  },
  light: {
    idle: {
      colors: ["#E11D48", "#3F3F46", "#F1F2F6"],
      speed: 0.65,
      wobble: 0.55,
      glow: 0.58,
      bleed: 0.16,
      highlight: 0.9,
      trail: 0.85,
    },
    listening: {
      colors: ["#0284C7", "#38BDF8", "#F1F2F6"],
      speed: 1.5,
      wobble: 0.95,
      glow: 0.72,
      bleed: 0.24,
      highlight: 1.15,
      trail: 1.2,
    },
    processing: {
      colors: ["#E11D48", "#FB7185", "#F1F2F6"],
      speed: 2.1,
      wobble: 0.75,
      glow: 0.66,
      bleed: 0.2,
      highlight: 1.25,
      trail: 1.35,
    },
    done: {
      colors: ["#18181B", "#E11D48", "#F1F2F6"],
      speed: 0.85,
      wobble: 0.35,
      glow: 0.62,
      bleed: 0.16,
      highlight: 0.9,
      trail: 0.85,
    },
    error: {
      colors: ["#D97706", "#F59E0B", "#F1F2F6"],
      speed: 1.25,
      wobble: 0.9,
      glow: 0.65,
      bleed: 0.2,
      highlight: 1.0,
      trail: 1.0,
    },
  },
};

const BAR_WEIGHTS = [0.48, 0.82, 1.0, 0.78, 0.52];

function OrbCenterCore({
  state,
  audioLevel,
  size,
}: {
  state: OrbVisualState;
  audioLevel: number;
  size: number;
}) {
  const coreDiameter = Math.max(44, Math.round(size * 0.25));
  const accentColor =
    state === "listening"
      ? "var(--accent-2)"
      : state === "done"
        ? "#22a06b"
        : state === "error"
          ? "var(--danger)"
          : "var(--accent)";

  return (
    <div
      className="pointer-events-none relative z-10 flex items-center justify-center rounded-full border shadow-sm transition-colors duration-200"
      style={{
        width: coreDiameter,
        height: coreDiameter,
        backgroundColor: "var(--surface)",
        borderColor: state === "listening" ? "var(--accent-2)" : "var(--border-subtle)",
      }}
    >
      {state === "listening" ? (
        <span className="flex items-center gap-[3px]" aria-hidden="true">
          {BAR_WEIGHTS.map((weight, index) => {
            const barHeight = Math.round(6 + Math.min(1, audioLevel) * 14 * weight);
            return (
              <span
                key={index}
                className="w-[2.5px] rounded-full transition-[height] duration-75"
                style={{
                  height: `${barHeight}px`,
                  backgroundColor: "var(--accent-2)",
                }}
              />
            );
          })}
        </span>
      ) : state === "processing" ? (
        <StatusMark status="running" color="var(--accent)" size={18} />
      ) : state === "done" ? (
        <StatusMark status="done" doneColor="var(--accent)" size={18} />
      ) : state === "error" ? (
        <StatusMark status="failed" errorColor="var(--danger)" size={18} />
      ) : (
        <Mic
          className="h-4 w-4 transition-transform duration-150 group-hover:scale-110"
          strokeWidth={1.6}
          style={{ color: accentColor }}
        />
      )}
    </div>
  );
}

/**
 * Lightweight 2D SVG/CSS fallback orb used when "Low-power visuals" or "Reduced Motion" is enabled,
 * or on environments without WebGL2.
 */
function VoiceOrb2DFallback({
  state,
  audioLevel,
  size,
  onClick,
}: {
  state: OrbVisualState;
  audioLevel: number;
  size: number;
  onClick?: () => void;
}) {
  const accentColor =
    state === "listening"
      ? "var(--accent-2)"
      : state === "done"
        ? "#22a06b"
        : state === "error"
          ? "var(--danger)"
          : "var(--accent)";

  const scale = state === "listening" ? 1 + audioLevel * 0.1 : state === "done" ? 1.04 : 1;

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label="Voice instrument orb — click to dictate"
      animate={
        state === "error"
          ? { x: [0, -4, 4, -2, 0] }
          : { scale, x: 0 }
      }
      transition={{ duration: 0.22, ease: UNSLOP_EASE }}
      className="group relative flex cursor-pointer items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
      style={{ width: size, height: size }}
    >
      <motion.span
        animate={{
          scale: state === "listening" ? 1 + audioLevel * 0.08 : 1,
          opacity: state === "listening" ? 0.55 : 0.25,
        }}
        transition={SPRING_SMOOTH}
        className="pointer-events-none absolute inset-4 rounded-full border"
        style={{ borderColor: accentColor }}
      />
      <span
        className="pointer-events-none absolute inset-10 rounded-full border"
        style={{ borderColor: "var(--border-subtle)" }}
      />
      <OrbCenterCore state={state} audioLevel={audioLevel} size={size} />
    </motion.button>
  );
}

class OrbErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  override state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  override render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

/**
 * Hero Voice Instrument powered by React Bits WebGL2 acoustic ring shader (`Orb.tsx`),
 * calibrated for both Midnight Zinc dark and Crisp light surfaces, with DPR caps and
 * automatic idle pause when unfocused.
 */
export function VoiceOrb3D({
  state,
  audioLevel,
  orbStyle = "aura",
  lowPower = false,
  onClick,
  size = 224,
  backdrop = "surface",
}: VoiceOrb3DProps) {
  const appearance = useResolvedAppearance();
  const [isVisible, setIsVisible] = useState(
    typeof document !== "undefined" ? !document.hidden : true
  );
  const [isFocused, setIsFocused] = useState(
    typeof document !== "undefined" ? document.hasFocus() : true
  );
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const handleVis = () => setIsVisible(!document.hidden);
    const handleFocus = () => setIsFocused(true);
    const handleBlur = () => setIsFocused(false);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handleMq = (e: MediaQueryListEvent) => setReducedMotion(e.matches);

    document.addEventListener("visibilitychange", handleVis);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("blur", handleBlur);
    mq.addEventListener("change", handleMq);
    return () => {
      document.removeEventListener("visibilitychange", handleVis);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("blur", handleBlur);
      mq.removeEventListener("change", handleMq);
    };
  }, []);

  const fallback2D = (
    <VoiceOrb2DFallback
      state={state}
      audioLevel={audioLevel}
      size={size}
      onClick={onClick}
    />
  );

  if (lowPower || reducedMotion) {
    return fallback2D;
  }

  const pauseOrb = !isVisible || (!isFocused && state === "idle");
  const isDark = appearance.base === "dark";
  const basePalette = ORB_PALETTE[appearance.base][state];
  const backgroundHex =
    backdrop === "bg"
      ? appearance.meta.bgHex
      : backdrop === "surface-2"
        ? appearance.meta.surface2Hex
        : appearance.meta.surfaceHex;
  const dynamicColors: [string, string, string] =
    state === "listening"
      ? [appearance.accent2, appearance.accentLight, isDark ? backgroundHex : appearance.meta.surfaceHex]
      : state === "processing"
        ? [appearance.accentLight, appearance.accentColor, backgroundHex]
        : state === "error"
          ? ["#f59e0b", "#fde68a", backgroundHex]
          : state === "done"
            ? [appearance.meta.textHex, appearance.accentColor, backgroundHex]
            : [appearance.accentColor, isDark ? appearance.accentLight : appearance.meta.mutedHex, backgroundHex];
  const palette = { ...basePalette, colors: dynamicColors };
  const levelBoost = state === "listening" ? Math.min(1, audioLevel) : 0;

  if (orbStyle === "wireframe") {
    return (
      <OrbErrorBoundary fallback={fallback2D}>
        <motion.div
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onClick?.();
            }
          }}
          aria-label="Wireframe geodesic voice orb — drag to spin or click to dictate"
          animate={state === "error" ? { x: [0, -4, 4, -2, 0] } : { x: 0 }}
          transition={{ duration: 0.32, ease: UNSLOP_EASE }}
          className="group relative flex select-none items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          style={{ width: size, height: size }}
        >
          <div className="absolute inset-0 overflow-hidden rounded-full">
            <WireframeBallOrb
              size={size}
              accentColor={appearance.accentColor}
              accent2={appearance.accent2}
              mutedColor={appearance.meta.mutedHex}
              state={state}
              audioLevel={audioLevel}
              paused={pauseOrb}
              onActivate={onClick}
            />
          </div>
          <OrbCenterCore state={state} audioLevel={audioLevel} size={size} />
        </motion.div>
      </OrbErrorBoundary>
    );
  }

  if (orbStyle === "fog") {
    return (
      <OrbErrorBoundary fallback={fallback2D}>
        <motion.div
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onClick?.();
            }
          }}
          aria-label="Volumetric fog sphere voice orb — click to dictate"
          animate={state === "error" ? { x: [0, -4, 4, -2, 0] } : { x: 0 }}
          transition={{ duration: 0.32, ease: UNSLOP_EASE }}
          className="group relative flex cursor-pointer select-none items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          style={{ width: size, height: size }}
        >
          <div className="absolute inset-0 overflow-hidden rounded-full">
            <FogSphereOrb
              size={size}
              accentColor={appearance.accentColor}
              accentLight={appearance.accentLight}
              accent2={appearance.accent2}
              backgroundColor={backgroundHex}
              state={state}
              audioLevel={audioLevel}
              paused={pauseOrb}
              onActivate={onClick}
            />
          </div>
          <OrbCenterCore state={state} audioLevel={audioLevel} size={size} />
        </motion.div>
      </OrbErrorBoundary>
    );
  }

  return (
    <OrbErrorBoundary fallback={fallback2D}>
      <motion.div
        onClick={onClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick?.();
          }
        }}
        aria-label="Interactive acoustic voice orb — click to dictate"
        animate={state === "error" ? { x: [0, -4, 4, -2, 0] } : { x: 0 }}
        transition={{ duration: 0.32, ease: UNSLOP_EASE }}
        className="group relative flex cursor-pointer select-none items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        style={{
          width: size,
          height: size,
        }}
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-full">
          <Orb
            colors={palette.colors}
            backgroundColor={backgroundHex}
            size={0.92 + levelBoost * 0.1}
            glow={palette.glow + levelBoost * 0.45}
            bleed={palette.bleed}
            wobble={palette.wobble + levelBoost * 1.25}
            highlight={palette.highlight + levelBoost * 0.35}
            trail={palette.trail}
            speed={palette.speed + levelBoost * 2.1}
            hoverIntensity={0.65}
            forceHoverState={state === "listening" || state === "processing"}
            followCursor={true}
            clickPulse={true}
            intro={false}
            paused={pauseOrb}
            dpr={1.5}
          />
        </div>

        <OrbCenterCore state={state} audioLevel={audioLevel} size={size} />
      </motion.div>
    </OrbErrorBoundary>
  );
}
