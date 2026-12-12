import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Float, Lightformer, MeshDistortMaterial, Sparkles } from "@react-three/drei";
import { motion } from "motion/react";
import * as THREE from "three";
import type { PillStatus } from "../../../shared/ipc.js";
import { SPRING_BOUNCY, SPRING_SMOOTH } from "../design/motion.js";

export type OrbVisualState = PillStatus;

interface VoiceOrb3DProps {
  state: OrbVisualState;
  audioLevel: number;
  lowPower?: boolean;
  onClick?: () => void;
  size?: number;
}

const STATE_COLORS: Record<
  OrbVisualState,
  { core: string; emissive: string; rim: string; distort: number; speed: number }
> = {
  idle: {
    core: "#1b1411",
    emissive: "#d97b24",
    rim: "#f3c189",
    distort: 0.3,
    speed: 1.15,
  },
  listening: {
    core: "#0e3b38",
    emissive: "#1d8a82",
    rim: "#58d5c9",
    distort: 0.56,
    speed: 3.1,
  },
  processing: {
    core: "#3a2314",
    emissive: "#e8923a",
    rim: "#ffd08e",
    distort: 0.42,
    speed: 3.8,
  },
  done: {
    core: "#113628",
    emissive: "#22a06b",
    rim: "#6fe3ad",
    distort: 0.16,
    speed: 1.5,
  },
  error: {
    core: "#3d1b18",
    emissive: "#e06c58",
    rim: "#ff9a8a",
    distort: 0.34,
    speed: 2.2,
  },
};

function LivingOrbMesh({
  state,
  audioLevel,
}: {
  state: OrbVisualState;
  audioLevel: number;
}) {
  const groupRef = useRef<THREE.Group>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const materialRef = useRef<any>(null);
  const smoothedLevel = useRef(0);
  const targetColor = useMemo(() => new THREE.Color(), []);
  const targetEmissive = useMemo(() => new THREE.Color(), []);

  useFrame((rootState, delta) => {
    const dt = Math.min(delta, 0.05);
    const config = STATE_COLORS[state];

    smoothedLevel.current = THREE.MathUtils.lerp(
      smoothedLevel.current,
      state === "listening" ? audioLevel : 0,
      dt * 12
    );
    const levelBoost = smoothedLevel.current;

    if (groupRef.current) {
      const targetScale =
        state === "listening"
          ? 1.07 + levelBoost * 0.28
          : state === "processing"
            ? 1.03 + Math.sin(rootState.clock.elapsedTime * 3) * 0.03
            : state === "done"
              ? 1.1
              : 1.0;

      const s = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, dt * 8);
      groupRef.current.scale.setScalar(s);

      // Gentle mouse parallax tilt
      const px = rootState.pointer.x * 0.25;
      const py = rootState.pointer.y * 0.2;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        px + (state === "processing" ? rootState.clock.elapsedTime * 0.7 : rootState.clock.elapsedTime * 0.12),
        dt * 4
      );
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, -py, dt * 4);
    }

    if (materialRef.current) {
      targetColor.set(config.core);
      targetEmissive.set(config.emissive);
      materialRef.current.color.lerp(targetColor, dt * 6);
      materialRef.current.emissive.lerp(targetEmissive, dt * 6);
      materialRef.current.emissiveIntensity =
        state === "listening"
          ? 0.52 + levelBoost * 0.85
          : state === "processing"
            ? 0.62
            : state === "done"
              ? 0.58
              : 0.24;
      materialRef.current.distort = THREE.MathUtils.lerp(
        materialRef.current.distort,
        config.distort + levelBoost * 0.28,
        dt * 7
      );
      materialRef.current.speed = config.speed + levelBoost * 2.2;
    }
  });

  return (
    <group ref={groupRef}>
      <Float speed={state === "idle" ? 1.6 : 2.6} rotationIntensity={0.22} floatIntensity={0.28}>
        <mesh>
          <sphereGeometry args={[1.18, 48, 48]} />
          <MeshDistortMaterial
            ref={materialRef}
            color={STATE_COLORS[state].core}
            emissive={STATE_COLORS[state].emissive}
            emissiveIntensity={0.35}
            roughness={0.22}
            metalness={0.68}
            clearcoat={0.75}
            clearcoatRoughness={0.18}
            distort={STATE_COLORS[state].distort}
            speed={STATE_COLORS[state].speed}
          />
        </mesh>
      </Float>

      {state === "processing" && (
        <Sparkles
          count={26}
          scale={3.1}
          size={2.8}
          speed={0.9}
          opacity={0.75}
          color="#ffd08e"
        />
      )}
    </group>
  );
}

/**
 * Lightweight 2D SVG/CSS fallback orb used when "Low-power visuals" or "Reduced Motion" is enabled,
 * or on environments without WebGL.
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

  const scale = state === "listening" ? 1 + audioLevel * 0.14 : state === "done" ? 1.06 : 1;

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label="Voice instrument orb"
      animate={
        state === "error"
          ? { x: [0, -8, 8, -4, 4, 0], scale: 0.96 }
          : { scale, x: 0 }
      }
      transition={SPRING_BOUNCY}
      className="relative flex items-center justify-center rounded-full focus:outline-none"
      style={{ width: size, height: size }}
    >
      <motion.span
        animate={{
          scale: state === "listening" ? [1, 1.18 + audioLevel * 0.16, 1] : [1, 1.05, 1],
          opacity: state === "listening" ? [0.3, 0.55, 0.3] : [0.16, 0.26, 0.16],
        }}
        transition={{
          repeat: Infinity,
          duration: state === "listening" ? 1.2 : 3.2,
          ease: "easeInOut",
        }}
        className="absolute inset-4 rounded-full blur-xl"
        style={{ backgroundColor: accentColor }}
      />
      <motion.div
        animate={{ rotate: state === "processing" ? 360 : 0 }}
        transition={
          state === "processing"
            ? { repeat: Infinity, duration: 4, ease: "linear" }
            : SPRING_SMOOTH
        }
        className="relative flex h-[64%] w-[64%] items-center justify-center rounded-full border shadow-lg"
        style={{
          backgroundColor: "var(--surface-2)",
          borderColor: accentColor,
          boxShadow: `inset 0 0 32px ${accentColor}40, 0 12px 32px rgba(0,0,0,0.28)`,
        }}
      >
        <span
          className="h-3.5 w-3.5 rounded-full"
          style={{ backgroundColor: accentColor }}
        />
      </motion.div>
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
 * Hero interactive 3D Voice Orb with strict desktop performance controls:
 * caps DPR at 1.5, pauses WebGL when hidden or idle+unfocused, and swaps cleanly
 * to 2D when Low-power visuals is turned on.
 */
export function VoiceOrb3D({
  state,
  audioLevel,
  lowPower = false,
  onClick,
  size = 240,
}: VoiceOrb3DProps) {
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

  // Keep 1 resting demand frame when unfocused+idle so WebGL renders frame 1 cleanly without background loops
  const pauseCanvas = !isVisible || (!isFocused && state === "idle");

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
        aria-label="Interactive 3D voice orb — click to dictate"
        animate={
          state === "error"
            ? { x: [0, -8, 8, -4, 4, 0] }
            : { x: 0 }
        }
        transition={SPRING_SNAPPY_FALLBACK}
        className="relative cursor-pointer select-none rounded-full focus:outline-none focus-visible:ring-2"
        style={{
          width: size,
          height: size,
          borderColor: "var(--ring)",
        }}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-5 rounded-full blur-2xl transition-opacity duration-500"
          style={{
            backgroundColor:
              state === "listening"
                ? "var(--accent-2)"
                : state === "error"
                  ? "var(--danger)"
                  : "var(--accent)",
            opacity: state === "listening" ? 0.28 : 0.14,
          }}
        />
        <Canvas
          dpr={[1, 1.5]}
          frameloop={pauseCanvas ? "demand" : "always"}
          camera={{ position: [0, 0, 3.65], fov: 40 }}
          gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
        >
          <OrbDemandInvalidator trigger={`${state}:${pauseCanvas}:${size}`} />
          <ambientLight intensity={0.55} />
          <pointLight
            position={[2.5, 2.5, 3]}
            intensity={18}
            color={state === "listening" ? "#58d5c9" : "#f5a552"}
          />
          <pointLight
            position={[-2.5, -1.8, 2]}
            intensity={9}
            color={state === "processing" ? "#ffcf8c" : "#1d8a82"}
          />
          {/* Procedural lighting environment (100% offline, baked once cleanly) */}
          <Environment resolution={64} frames={1}>
            <Lightformer
              form="circle"
              intensity={2.4}
              position={[3, 3, 2]}
              scale={3}
              color="#ffcf99"
            />
            <Lightformer
              form="ring"
              intensity={1.4}
              position={[-3, -2, 2]}
              scale={3}
              color="#43b5ab"
            />
          </Environment>
          <LivingOrbMesh state={state} audioLevel={audioLevel} />
        </Canvas>
      </motion.div>
    </OrbErrorBoundary>
  );
}

function OrbDemandInvalidator({ trigger }: { trigger: string }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
  }, [invalidate, trigger]);
  return null;
}

const SPRING_SNAPPY_FALLBACK = {
  duration: 0.35,
  ease: "easeInOut" as const,
};
