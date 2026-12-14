import { useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  BookText,
  History,
  Home,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { SPRING_BOUNCY } from "../../design/motion.js";

export type NavTab = "home" | "history" | "dictionary" | "styles" | "settings";

export interface ArcWorkspaceStats {
  historyCount: number;
  dictionaryCount: number;
  customStylesCount: number;
  appRulesCount: number;
  presetLabel: string;
  bgLabel: string;
  accentColor: string;
  accent2: string;
  hotkeyLabel: string;
  languageLabel: string;
  isListening: boolean;
}

export interface ArcTabMeta {
  id: NavTab;
  label: string;
  headline: string;
  desc: string;
  icon: typeof Home;
}

export const ARC_ITEMS: readonly ArcTabMeta[] = [
  {
    id: "home",
    label: "Studio",
    headline: "Voice Canvas",
    desc: "Speak naturally in 20 languages with live tone and script shaping.",
    icon: Home,
  },
  {
    id: "history",
    label: "History",
    headline: "Transcript Vault",
    desc: "Replay past dictations, edit spellings inline, and teach Vaani.",
    icon: History,
  },
  {
    id: "dictionary",
    label: "Dictionary",
    headline: "Personal Lexicon",
    desc: "Lock in custom names, Indian terms, and domain vocabulary.",
    icon: BookText,
  },
  {
    id: "styles",
    label: "Styles",
    headline: "Tone & App Rules",
    desc: "Switch writing tone and language automatically per focused app.",
    icon: SlidersHorizontal,
  },
  {
    id: "settings",
    label: "Settings",
    headline: "Studio Controls",
    desc: "Customize themes, fonts, orb styles, shaders, and shortcuts.",
    icon: Settings,
  },
];

function getMetricBadge(id: NavTab, stats: ArcWorkspaceStats): string {
  switch (id) {
    case "home":
      return stats.isListening ? "Live mic" : stats.languageLabel;
    case "history":
      return `${stats.historyCount} saved`;
    case "dictionary":
      return `${stats.dictionaryCount} terms`;
    case "styles":
      return `${stats.customStylesCount + stats.appRulesCount} rules`;
    case "settings":
      return stats.presetLabel;
  }
}

function ArcPreviewArtwork({
  item,
  stats,
}: {
  item: ArcTabMeta;
  stats: ArcWorkspaceStats;
}) {
  if (item.id === "home") {
    return (
      <div className="flex h-16 w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3.5">
        <div className="relative flex h-9 w-9 items-center justify-center">
          <div
            className="h-8 w-8 rounded-full border-2"
            style={{
              borderColor: stats.isListening ? "var(--accent-2)" : "var(--accent)",
              boxShadow: `0 0 18px -4px ${stats.isListening ? stats.accent2 : stats.accentColor}`,
            }}
          />
          <div
            className="absolute h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: stats.isListening ? "var(--accent-2)" : "var(--accent)" }}
          />
        </div>
        <div className="space-y-0.5 text-right">
          <div className="text-[10px]" style={{ color: "var(--muted)" }}>
            Push-to-talk
          </div>
          <div className="font-mono-key rounded border border-[var(--border-subtle)] bg-[var(--surface)]/75 px-1.5 py-0.5 text-[10px]">
            {stats.hotkeyLabel}
          </div>
        </div>
      </div>
    );
  }

  if (item.id === "history") {
    return (
      <div className="flex h-16 w-full flex-col justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3.5">
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: "var(--accent)" }} />
          <span className="h-1.5 flex-1 rounded-full bg-[var(--text)]/22" />
        </div>
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full opacity-60" style={{ backgroundColor: "var(--accent-2)" }} />
          <span className="h-1.5 w-4/5 rounded-full bg-[var(--text)]/15" />
        </div>
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full opacity-40" style={{ backgroundColor: "var(--muted)" }} />
          <span className="h-1.5 w-2/3 rounded-full bg-[var(--text)]/12" />
        </div>
      </div>
    );
  }

  if (item.id === "dictionary") {
    return (
      <div className="flex h-16 w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3.5 text-xs">
        <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface)]/60 px-2 py-0.5 opacity-75">
          wani
        </span>
        <span className="font-mono-key" style={{ color: "var(--accent)" }}>
          -&gt;
        </span>
        <span
          className="rounded-md border px-2 py-0.5 font-medium"
          style={{
            borderColor: "var(--accent)",
            backgroundColor: "var(--accent-soft)",
          }}
        >
          Vaani
        </span>
      </div>
    );
  }

  if (item.id === "styles") {
    return (
      <div className="flex h-16 w-full flex-col justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3.5">
        <div className="flex items-center gap-1.5 text-[10px]">
          <span
            className="rounded border px-2 py-0.5 font-medium"
            style={{ borderColor: "var(--accent)", backgroundColor: "var(--accent-soft)" }}
          >
            Formal
          </span>
          <span className="rounded border border-[var(--border-subtle)] px-2 py-0.5 opacity-65">
            Casual
          </span>
          <span className="rounded border border-[var(--border-subtle)] px-2 py-0.5 opacity-65">
            Pro
          </span>
        </div>
        <div className="text-[10px]" style={{ color: "var(--muted)" }}>
          Auto-matches active window
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-16 w-full flex-col justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3.5 text-[11px]">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-medium">
          <Palette className="h-3 w-3" style={{ color: "var(--accent)" }} />
          <span>{stats.presetLabel}</span>
        </span>
        <span
          className="h-3 w-3 rounded-full border border-white/25"
          style={{ backgroundColor: stats.accentColor }}
        />
      </div>
      <div className="flex items-center gap-1.5 text-[10px]" style={{ color: "var(--muted)" }}>
        <Sparkles className="h-3 w-3" style={{ color: "var(--accent-2)" }} />
        <span>{stats.bgLabel}</span>
      </div>
    </div>
  );
}

interface VerticalArcSidebarProps {
  open: boolean;
  onToggleOpen: () => void;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  stats: ArcWorkspaceStats;
}

/**
 * Pure middle-left vertical orbital Arc Scroll navigation dock:
 * floats cleanly at vertical center without any bulky sidebar chrome or colliding boxes.
 * Hovering an item reveals a collision-free preview flyout beside the curve.
 */
export function VerticalArcSidebar({
  open,
  onToggleOpen,
  activeTab,
  onSelectTab,
  stats,
}: VerticalArcSidebarProps) {
  const reducedMotion = useReducedMotion();
  const [hoveredTab, setHoveredTab] = useState<NavTab | null>(null);
  const wheelCooldownRef = useRef(0);

  const activeIndex = Math.max(
    0,
    ARC_ITEMS.findIndex((item) => item.id === activeTab),
  );
  const focalId = hoveredTab ?? activeTab;
  const focalIndex = Math.max(
    0,
    ARC_ITEMS.findIndex((item) => item.id === focalId),
  );
  const previewMeta = ARC_ITEMS[focalIndex] ?? ARC_ITEMS[0]!;

  function handleWheel(event: React.WheelEvent<HTMLDivElement>) {
    if (Math.abs(event.deltaY) < 6) return;
    const now = performance.now();
    if (now - wheelCooldownRef.current < 130) return;
    wheelCooldownRef.current = now;

    const dir = event.deltaY > 0 ? 1 : -1;
    const nextIdx = Math.max(0, Math.min(ARC_ITEMS.length - 1, activeIndex + dir));
    const next = ARC_ITEMS[nextIdx];
    if (next && next.id !== activeTab) onSelectTab(next.id);
  }

  return (
    <aside
      onWheel={handleWheel}
      onMouseLeave={() => setHoveredTab(null)}
      aria-label="Workspace navigation"
      className="fixed top-1/2 left-4 z-30 -translate-y-1/2 select-none"
    >
      <AnimatePresence mode="wait" initial={false}>
        {!open ? (
          <motion.div
            key="arc-collapsed"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="vaani-glass flex flex-col items-center gap-2 rounded-full border px-1.5 py-2.5 shadow-sm"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <button
              type="button"
              onClick={onToggleOpen}
              aria-label="Open sidebar"
              title="Open Arc Scroll sidebar (Ctrl+B)"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full [transition:background-color_140ms_ease,color_140ms_ease] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
              style={{ color: "var(--muted)" }}
            >
              <PanelLeftOpen className="h-3.5 w-3.5" strokeWidth={1.7} />
            </button>

            <div className="flex flex-col items-center gap-1.5 py-1">
              {ARC_ITEMS.map((item) => {
                const active = item.id === activeTab;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={item.label}
                    title={item.label}
                    onClick={() => onSelectTab(item.id)}
                    className="flex h-4 w-4 cursor-pointer items-center justify-center rounded-full"
                  >
                    <span
                      className="rounded-full [transition:all_180ms_ease]"
                      style={{
                        width: active ? 7 : 4,
                        height: active ? 7 : 4,
                        backgroundColor: active ? "var(--accent)" : "var(--muted)",
                        opacity: active ? 1 : 0.45,
                        boxShadow: active ? "0 0 8px var(--accent)" : undefined,
                      }}
                    />
                  </button>
                );
              })}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="arc-expanded"
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="vaani-glass relative w-[196px] rounded-2xl border px-3 py-3"
            style={{
              borderColor: "var(--border-subtle)",
              boxShadow: "var(--card-highlight), 0 18px 40px -16px rgba(0, 0, 0, 0.25)",
            }}
          >
            {/* Compact header strip: scroll hint + close button */}
            <div className="mb-2 flex items-center justify-between pl-1">
              <span className="text-[10px] font-medium tracking-wide opacity-65">
                Scroll to switch
              </span>
              <button
                type="button"
                onClick={onToggleOpen}
                aria-label="Close sidebar"
                title="Collapse Arc sidebar (Ctrl+B)"
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg border [transition:background-color_140ms_ease,border-color_140ms_ease] hover:border-[var(--accent)] hover:bg-[var(--surface-2)]"
                style={{ borderColor: "var(--border-subtle)", color: "var(--muted)" }}
              >
                <PanelLeftClose className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>
            </div>

            {/* Pure flex curved Arc List — guaranteed zero vertical collisions */}
            <div className="relative flex items-center pl-4">
              <svg
                className="pointer-events-none absolute inset-y-0 left-0 h-full w-5"
                viewBox="0 0 20 210"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M 3 10 Q 17 105 3 200"
                  fill="none"
                  stroke="var(--border-subtle)"
                  strokeWidth="1.4"
                  strokeDasharray="3 4"
                />
              </svg>

              <nav className="flex w-full flex-col gap-1.5" aria-label="Main navigation">
                {ARC_ITEMS.map((item, idx) => {
                  const delta = idx - focalIndex;
                  const absDelta = Math.abs(delta);
                  const active = item.id === activeTab;
                  const focused = item.id === focalId;
                  const Icon = item.icon;

                  const arcX = Math.max(0, 12 - absDelta * absDelta * 2);
                  const scale = focused ? 1.03 : Math.max(0.9, 1 - absDelta * 0.032);
                  const rotate = reducedMotion ? 0 : Math.max(-4, Math.min(4, delta * -1.3));
                  const opacity = active || focused ? 1 : Math.max(0.58, 0.9 - absDelta * 0.1);

                  return (
                    <motion.button
                      key={item.id}
                      type="button"
                      aria-label={item.label}
                      aria-current={active ? "page" : undefined}
                      onMouseEnter={() => setHoveredTab(item.id)}
                      onClick={() => onSelectTab(item.id)}
                      animate={{
                        x: arcX,
                        scale,
                        rotate,
                        opacity,
                      }}
                      whileTap={{ scale: 0.96 }}
                      transition={reducedMotion ? { duration: 0.05 } : SPRING_BOUNCY}
                      className="flex h-8.5 w-[144px] cursor-pointer items-center justify-between rounded-xl border px-2.5 text-[12px] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                      style={{
                        backgroundColor: active
                          ? "var(--accent-soft)"
                          : focused
                            ? "var(--surface-2)"
                            : "transparent",
                        borderColor: active
                          ? "var(--accent)"
                          : focused
                            ? "var(--border-subtle)"
                            : "transparent",
                        boxShadow: active
                          ? "0 6px 16px -8px var(--accent-glow)"
                          : undefined,
                        color: active || focused ? "var(--text)" : "var(--muted)",
                        transformOrigin: "left center",
                      }}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <Icon
                          className="h-3.5 w-3.5 shrink-0"
                          strokeWidth={active ? 1.9 : 1.55}
                          style={{ color: active ? "var(--accent)" : undefined }}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {active && (
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: "var(--accent)" }}
                        />
                      )}
                    </motion.button>
                  );
                })}
              </nav>
            </div>

            {/* Clean hover-triggered preview card beside the turning arc (zero permanent clutter or overlap) */}
            <AnimatePresence>
              {hoveredTab !== null && (
                <motion.div
                  initial={{ opacity: 0, x: -8, scale: 0.97 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -6, scale: 0.97 }}
                  transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-none absolute top-1/2 left-full z-40 ml-3 w-[224px] -translate-y-1/2 rounded-2xl border p-3 backdrop-blur-2xl"
                  style={{
                    backgroundColor: "color-mix(in srgb, var(--surface) 95%, transparent)",
                    borderColor: "color-mix(in srgb, var(--accent) 40%, var(--border-subtle))",
                    boxShadow:
                      "var(--card-highlight), 0 22px 48px -14px rgba(0, 0, 0, 0.45), 0 0 28px -12px var(--accent-soft)",
                  }}
                >
                  <div className="space-y-2.5">
                    <ArcPreviewArtwork item={previewMeta} stats={stats} />
                    <div className="space-y-1 px-0.5">
                      <div className="flex items-center justify-between gap-2 text-xs font-medium">
                        <span className="truncate">{previewMeta.headline}</span>
                        <span
                          className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px]"
                          style={{
                            backgroundColor: "var(--accent-soft)",
                            color: "var(--text)",
                          }}
                        >
                          {getMetricBadge(previewMeta.id, stats)}
                        </span>
                      </div>
                      <p className="text-[11px] leading-snug" style={{ color: "var(--muted)" }}>
                        {previewMeta.desc}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  );
}
