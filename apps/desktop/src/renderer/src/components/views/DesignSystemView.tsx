import { useState } from "react";
import { motion } from "motion/react";
import { RotateCw } from "lucide-react";
import {
  SPRING_BOUNCY,
  SPRING_SMOOTH,
  SPRING_SNAPPY,
} from "../../design/motion.js";
import { VaaniLogo } from "../VaaniLogo.js";
import { VoiceOrb3D, type OrbVisualState } from "../VoiceOrb3D.js";
import { SquishSwitch } from "../react-bits/SquishSwitch.js";
import { Button } from "../ui/button.js";

interface DesignSystemViewProps {
  resolvedTheme: "light" | "dark";
  onToggleTheme: () => void;
  lowPowerVisuals: boolean;
}

const TOKEN_SWATCHES = [
  { name: "--bg (Canvas)", varName: "var(--bg)", hexDark: "#09090B", hexLight: "#FAFAFA" },
  { name: "--surface", varName: "var(--surface)", hexDark: "#111114", hexLight: "#FFFFFF" },
  { name: "--surface-2", varName: "var(--surface-2)", hexDark: "#18181B", hexLight: "#F1F1F4" },
  { name: "--accent (Emerald Signal)", varName: "var(--accent)", hexDark: "#10B981", hexLight: "#059669" },
  { name: "--accent-2 (Listening Pulse)", varName: "var(--accent-2)", hexDark: "#34D399", hexLight: "#10B981" },
  { name: "--text", varName: "var(--text)", hexDark: "#FAFAFA", hexLight: "#09090B" },
];

const ORB_STATES: OrbVisualState[] = ["idle", "listening", "processing", "done", "error"];

export function DesignSystemView({
  resolvedTheme,
  onToggleTheme,
  lowPowerVisuals,
}: DesignSystemViewProps) {
  const [orbState, setOrbState] = useState<OrbVisualState>("idle");
  const [simAudioLevel, setSimAudioLevel] = useState(0.55);
  const [logoReplayCount, setLogoReplayCount] = useState(0);
  const [force2DPreview, setForce2DPreview] = useState(lowPowerVisuals);
  const [springPulse, setSpringPulse] = useState(false);

  return (
    <div className="mx-auto max-w-4xl space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5" style={{ borderColor: "var(--border-subtle)" }}>
        <div>
          <span className="font-mono-key text-xs" style={{ color: "var(--accent)" }}>
            Design System · Tokens &amp; components
          </span>
          <h1 className="font-display mt-1 text-2xl font-semibold tracking-tight">
            Vaani Design Language
          </h1>
          <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
            Midnight Zinc Monochrome &amp; Emerald Signal paired with Crisp Light
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={onToggleTheme}>
          Theme: {resolvedTheme === "dark" ? "Midnight Zinc" : "Crisp Light"}
        </Button>
      </div>

      {/* Identity Logo + Interactive 3D Orb */}
      <div className="grid gap-6 md:grid-cols-2">
        <div
          className="flex flex-col justify-between space-y-5 rounded-2xl border p-6"
          style={{ backgroundColor: "var(--surface)", borderColor: "var(--border-subtle)" }}
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold">
                Brand Mark (Concept A — Shiro-Wave)
              </h2>
              <p className="text-xs" style={{ color: "var(--muted)" }}>
                Animated SVG stroke draw-on via anime.js
              </p>
            </div>
            <Button
              variant="outline"
              size="xs"
              onClick={() => setLogoReplayCount((c) => c + 1)}
            >
              <RotateCw className="h-3 w-3" /> Replay Draw
            </Button>
          </div>

          <div className="flex items-center gap-6 py-4">
            <VaaniLogo size={76} triggerKey={logoReplayCount} />
            <div className="space-y-1">
              <div className="font-display text-2xl font-bold tracking-tight">
                Vaani <span className="font-normal opacity-60">वाणी</span>
              </div>
              <p className="text-xs" style={{ color: "var(--muted)" }}>
                Devanagari shirorekha bar merging into an acoustic waveform & typing cursor.
              </p>
            </div>
          </div>
        </div>

        <div
          className="flex flex-col items-center space-y-4 rounded-2xl border p-6"
          style={{ backgroundColor: "var(--surface)", borderColor: "var(--border-subtle)" }}
        >
          <div className="flex w-full items-center justify-between">
            <h2 className="font-display text-base font-medium">3D Voice Orb</h2>
            <SquishSwitch
              width={36}
              height={20}
              radius={10}
              checked={force2DPreview}
              onChange={setForce2DPreview}
              label="2D preview"
              className="text-xs"
              ariaLabel="Toggle 2D low-power orb preview"
            />
          </div>

          <VoiceOrb3D
            state={orbState}
            audioLevel={orbState === "listening" ? simAudioLevel : 0}
            lowPower={force2DPreview}
            size={172}
          />

          <div className="flex flex-wrap justify-center gap-1.5">
            {ORB_STATES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setOrbState(st)}
                className="rounded-full border px-2.5 py-1 text-[11px] font-medium capitalize transition"
                style={{
                  backgroundColor: orbState === st ? "var(--accent-soft)" : "var(--surface-2)",
                  borderColor: orbState === st ? "var(--accent)" : "var(--border-subtle)",
                }}
              >
                {st}
              </button>
            ))}
          </div>

          {orbState === "listening" && (
            <label className="flex w-full items-center gap-3 text-[11px]" style={{ color: "var(--muted)" }}>
              <span>Simulated voice level</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={simAudioLevel}
                onChange={(e) => setSimAudioLevel(Number(e.target.value))}
                className="flex-1"
              />
            </label>
          )}
        </div>
      </div>

      {/* Color Swatches */}
      <div className="space-y-3">
        <h2 className="font-display text-base font-semibold">Color Tokens</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {TOKEN_SWATCHES.map((token) => (
            <div
              key={token.name}
              className="flex items-center gap-3 rounded-xl border p-3"
              style={{ backgroundColor: "var(--surface)", borderColor: "var(--border-subtle)" }}
            >
              <span
                className="h-9 w-9 shrink-0 rounded-lg border"
                style={{ backgroundColor: token.varName, borderColor: "var(--border-subtle)" }}
              />
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold">{token.name}</div>
                <div className="font-mono-key text-[11px]" style={{ color: "var(--muted)" }}>
                  {resolvedTheme === "dark" ? token.hexDark : token.hexLight}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Typography Scale (Latin + Devanagari + Tamil) */}
      <div
        className="space-y-4 rounded-2xl border p-6"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border-subtle)" }}
      >
        <h2 className="font-display text-base font-semibold">Multilingual Type Scale</h2>
        <div className="space-y-3">
          <div>
            <span className="font-mono-key text-[10px]" style={{ color: "var(--muted)" }}>
              Display / Bricolage Grotesque
            </span>
            <p className="font-display text-2xl font-bold">
              Speak naturally. Write anywhere.
            </p>
          </div>
          <div>
            <span className="font-mono-key text-[10px]" style={{ color: "var(--muted)" }}>
              UI & Body / Instrument Sans + Noto Sans Devanagari + Noto Sans Tamil
            </span>
            <p className="text-sm leading-relaxed">
              English clarity • हिंदी देवनागरी लिपि • தமிழ் எழுத்து • Hinglish phrasing
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button size="sm">Primary Action</Button>
            <Button variant="secondary" size="sm">Secondary</Button>
            <Button variant="outline" size="sm">Hairline Outline</Button>
            <Button variant="ghost" size="sm">Ghost</Button>
            <kbd
              className="font-mono-key rounded-md border px-2 py-1 text-xs"
              style={{ backgroundColor: "var(--surface-2)", borderColor: "var(--border-subtle)" }}
            >
              RightAlt
            </kbd>
          </div>
        </div>
      </div>

      {/* Shared Spring Motion Presets */}
      <div
        className="space-y-4 rounded-2xl border p-6"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--border-subtle)" }}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold">Motion Spring Presets</h2>
          <Button variant="outline" size="xs" onClick={() => setSpringPulse((p) => !p)}>
            Trigger Springs
          </Button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { name: "Snappy (Controls & pill)", transition: SPRING_SNAPPY },
            { name: "Smooth (Page transitions)", transition: SPRING_SMOOTH },
            { name: "Calibrated spring (Orb states)", transition: SPRING_BOUNCY },
          ].map((preset) => (
            <div
              key={preset.name}
              className="rounded-xl border p-3"
              style={{ backgroundColor: "var(--surface-2)", borderColor: "var(--border-subtle)" }}
            >
              <div className="mb-3 text-xs font-medium">{preset.name}</div>
              <motion.div
                animate={{ x: springPulse ? 96 : 0 }}
                transition={preset.transition}
                className="h-4 w-4 rounded-full"
                style={{ backgroundColor: "var(--accent)" }}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
