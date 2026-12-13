import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  BookText,
  ChevronDown,
  History,
  Home,
  Orbit,
  Palette,
  PanelTopOpen,
  Settings,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { SPRING_BOUNCY, SPRING_SNAPPY } from "../../design/motion.js";
import { VaaniLogo } from "../VaaniLogo.js";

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
    desc: "Customize color palettes, accent glow, shaders, and shortcuts.",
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
      <div className="flex h-20 w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] px-4">
        <div className="relative flex h-11 w-11 items-center justify-center">
          <div
            className="h-10 w-10 rounded-full border-2"
            style={{
              borderColor: stats.isListening ? "var(--accent-2)" : "var(--accent)",
              boxShadow: `0 0 22px -4px ${stats.isListening ? stats.accent2 : stats.accentColor}`,
            }}
          />
          <div
            className="absolute h-3 w-3 rounded-full"
            style={{ backgroundColor: stats.isListening ? "var(--accent-2)" : "var(--accent)" }}
          />
        </div>
        <div className="space-y-1 text-right">
          <div className="text-[11px] font-medium" style={{ color: "var(--muted)" }}>
            Push-to-talk
          </div>
          <div className="font-mono-key rounded-md border border-[var(--border-subtle)] bg-[var(--surface)]/75 px-2 py-0.5 text-[11px]">
            {stats.hotkeyLabel}
          </div>
        </div>
      </div>
    );
  }

  if (item.id === "history") {
    return (
      <div className="flex h-20 w-full flex-col justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] px-4">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--accent)" }} />
          <span className="h-2 flex-1 rounded-full bg-[var(--text)]/22" />
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full opacity-60" style={{ backgroundColor: "var(--accent-2)" }} />
          <span className="h-2 w-4/5 rounded-full bg-[var(--text)]/15" />
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full opacity-40" style={{ backgroundColor: "var(--muted)" }} />
          <span className="h-2 w-2/3 rounded-full bg-[var(--text)]/12" />
        </div>
      </div>
    );
  }

  if (item.id === "dictionary") {
    return (
      <div className="flex h-20 w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] px-4 text-xs">
        <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)]/60 px-2.5 py-1 opacity-75">
          wani
        </span>
        <span className="font-mono-key" style={{ color: "var(--accent)" }}>
          -&gt;
        </span>
        <span
          className="rounded-lg border px-2.5 py-1 font-medium"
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
      <div className="flex h-20 w-full flex-col justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] px-4">
        <div className="flex items-center gap-1.5 text-[11px]">
          <span
            className="rounded-md border px-2 py-0.5 font-medium"
            style={{ borderColor: "var(--accent)", backgroundColor: "var(--accent-soft)" }}
          >
            Formal
          </span>
          <span className="rounded-md border border-[var(--border-subtle)] px-2 py-0.5 opacity-65">
            Casual
          </span>
          <span className="rounded-md border border-[var(--border-subtle)] px-2 py-0.5 opacity-65">
            Pro
          </span>
        </div>
        <div className="text-[10px]" style={{ color: "var(--muted)" }}>
          Auto-matches active window title
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-20 w-full flex-col justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-2)] px-4 text-xs">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-medium">
          <Palette className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
          <span>{stats.presetLabel}</span>
        </span>
        <span
          className="h-3.5 w-3.5 rounded-full border border-white/25"
          style={{ backgroundColor: stats.accentColor }}
        />
      </div>
      <div className="flex items-center gap-1.5 text-[11px]" style={{ color: "var(--muted)" }}>
        <Sparkles className="h-3 w-3" style={{ color: "var(--accent-2)" }} />
        <span>{stats.bgLabel}</span>
      </div>
    </div>
  );
}

/**
 * Horizontal curved Arc Dock placed cleanly inside the top header bar:
 * gently lifts & scales items along a shallow circular arc with spring physics and wheel support.
 */
export function HorizontalArcDock({
  activeTab,
  onSelectTab,
}: {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}) {
  const reducedMotion = useReducedMotion();
  const [hoveredTab, setHoveredTab] = useState<NavTab | null>(null);
  const wheelCooldownRef = useRef(0);
  const activeIndex = Math.max(
    0,
    ARC_ITEMS.findIndex((item) => item.id === activeTab),
  );
  const focusIndex = hoveredTab
    ? Math.max(0, ARC_ITEMS.findIndex((item) => item.id === hoveredTab))
    : activeIndex;

  function handleWheel(event: React.WheelEvent<HTMLElement>) {
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (Math.abs(delta) < 6) return;
    const now = performance.now();
    if (now - wheelCooldownRef.current < 130) return;
    wheelCooldownRef.current = now;

    const dir = delta > 0 ? 1 : -1;
    const nextIdx = Math.max(0, Math.min(ARC_ITEMS.length - 1, activeIndex + dir));
    const next = ARC_ITEMS[nextIdx];
    if (next && next.id !== activeTab) onSelectTab(next.id);
  }

  return (
    <nav
      aria-label="Main navigation"
      onWheel={handleWheel}
      onMouseLeave={() => setHoveredTab(null)}
      className="vaani-glass relative flex h-10 items-center gap-1 rounded-full border px-2 shadow-sm"
      style={{ borderColor: "var(--border-subtle)" }}
    >
      {ARC_ITEMS.map((item, idx) => {
        const active = item.id === activeTab;
        const delta = idx - focusIndex;
        const absDelta = Math.abs(delta);
        const Icon = item.icon;
        // Gentle non-overlapping parabolic arc (center lifted cleanly, ends subtly tucked down)
        const arcY = reducedMotion ? 0 : Math.min(2.5, absDelta * absDelta * 0.65) - (delta === 0 ? 1.5 : 0);
        const scale = active ? 1.02 : hoveredTab === item.id ? 1 : Math.max(0.93, 1 - absDelta * 0.02);

        return (
          <motion.button
            key={item.id}
            type="button"
            aria-label={item.label}
            aria-current={active ? "page" : undefined}
            onMouseEnter={() => setHoveredTab(item.id)}
            onClick={() => onSelectTab(item.id)}
            animate={{ y: arcY, scale }}
            whileTap={{ scale: 0.96 }}
            transition={reducedMotion ? { duration: 0.05 } : SPRING_BOUNCY}
            className="relative flex h-7.5 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12px] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            style={{
              color: active ? "var(--text)" : "var(--muted)",
            }}
          >
            {active && (
              <motion.span
                layoutId="arc-dock-active-pill"
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-full border"
                style={{
                  backgroundColor: "var(--accent-soft)",
                  borderColor: "var(--accent)",
                  boxShadow: "0 6px 16px -6px var(--accent-glow)",
                }}
              />
            )}
            <Icon
              className="relative z-10 h-3.5 w-3.5 shrink-0"
              strokeWidth={active ? 1.9 : 1.55}
              style={{ color: active ? "var(--accent)" : undefined }}
            />
            <span className="relative z-10 whitespace-nowrap">{item.label}</span>
          </motion.button>
        );
      })}
    </nav>
  );
}

/**
 * Spacious flexbox Arc List + Preview card switcher:
 * zero absolute stacking collisions — items flow safely in a clean flex column while
 * turning horizontally along a curved orbital spline beside a rich live preview panel.
 */
export function ArcSplitSwitcher({
  activeTab,
  onSelectTab,
  stats,
}: {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  stats: ArcWorkspaceStats;
}) {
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
    <div
      onWheel={handleWheel}
      onMouseLeave={() => setHoveredTab(null)}
      className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5"
    >
      {/* Flex-safe Curved Arc List (guaranteed zero item-to-item overlap) */}
      <div className="relative flex w-[224px] shrink-0 items-center py-2 pl-4 select-none">
        {/* Decorative orbital spine curve */}
        <svg
          className="pointer-events-none absolute inset-y-0 left-0 h-full w-6"
          viewBox="0 0 24 220"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M 3 12 Q 20 110 3 208"
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="1.5"
            strokeDasharray="3 4"
          />
        </svg>

        <div className="flex w-full flex-col gap-1.5" role="menu" aria-label="Arc workspace switcher">
          {ARC_ITEMS.map((item, idx) => {
            const delta = idx - focalIndex;
            const absDelta = Math.abs(delta);
            const active = item.id === activeTab;
            const focused = item.id === focalId;
            const Icon = item.icon;

            const arcX = Math.max(0, 14 - absDelta * absDelta * 2.4);
            const scale = focused ? 1.03 : Math.max(0.9, 1 - absDelta * 0.032);
            const rotate = reducedMotion ? 0 : Math.max(-4.5, Math.min(4.5, delta * -1.4));
            const opacity = active || focused ? 1 : Math.max(0.56, 0.9 - absDelta * 0.11);

            return (
              <motion.button
                key={item.id}
                type="button"
                role="menuitem"
                aria-label={`Switch to ${item.label}`}
                onMouseEnter={() => setHoveredTab(item.id)}
                onClick={() => onSelectTab(item.id)}
                animate={{
                  x: arcX,
                  scale,
                  rotate,
                  opacity,
                }}
                whileTap={{ scale: 0.97 }}
                transition={reducedMotion ? { duration: 0.05 } : SPRING_BOUNCY}
                className="flex h-9 w-[184px] cursor-pointer items-center justify-between rounded-xl border px-3 text-[13px] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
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
                    ? "0 8px 20px -10px var(--accent-glow)"
                    : undefined,
                  color: active || focused ? "var(--text)" : "var(--muted)",
                  transformOrigin: "left center",
                }}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className="h-4 w-4 shrink-0"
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
        </div>
      </div>

      {/* Rich synchronized preview card beside the turning arc */}
      <div
        className="w-[244px] shrink-0 rounded-xl border bg-[var(--surface-2)]/55 p-3"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={previewMeta.id}
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.13, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-2.5"
          >
            <ArcPreviewArtwork item={previewMeta} stats={stats} />
            <div className="space-y-1 px-0.5">
              <div className="flex items-center justify-between gap-2 text-xs font-medium">
                <span className="truncate">{previewMeta.headline}</span>
                <span
                  className="shrink-0 rounded-full px-2 py-0.5 text-[10px]"
                  style={{
                    backgroundColor: "var(--accent-soft)",
                    color: "var(--text)",
                  }}
                >
                  {getMetricBadge(previewMeta.id, stats)}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: "var(--muted)" }}>
                {previewMeta.desc}
              </p>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

interface CollapsedNavChipProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenNav: () => void;
  stats: ArcWorkspaceStats;
}

/**
 * Minimal top-left corner capsule when navigation is closed ("zero wasted space"):
 * lets the user restore the top nav OR open the Arc Split Switcher cleanly.
 */
export function CollapsedNavChip({
  activeTab,
  onSelectTab,
  onOpenNav,
  stats,
}: CollapsedNavChipProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const activeMeta = ARC_ITEMS.find((item) => item.id === activeTab) ?? ARC_ITEMS[0]!;

  useEffect(() => {
    if (!popoverOpen) return undefined;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node | null)) {
        setPopoverOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPopoverOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [popoverOpen]);

  return (
    <div ref={rootRef} className="absolute top-4 left-6 z-30">
      <div
        className="vaani-glass inline-flex items-center rounded-full border p-0.5 shadow-sm"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <button
          type="button"
          onClick={onOpenNav}
          aria-label="Open navigation bar"
          title="Restore navigation bar (Ctrl+B)"
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full [transition:background-color_140ms_ease,color_140ms_ease] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
          style={{ color: "var(--muted)" }}
        >
          <PanelTopOpen className="h-3.5 w-3.5" strokeWidth={1.7} />
        </button>

        <span className="h-3.5 w-px bg-[var(--border-subtle)]" />

        <button
          type="button"
          onClick={() => setPopoverOpen((prev) => !prev)}
          aria-label="Switch workspace tab"
          aria-expanded={popoverOpen}
          title="Open Arc workspace switcher"
          className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium [transition:background-color_140ms_ease] hover:bg-[var(--surface-2)]"
          style={{ color: "var(--text)" }}
        >
          <VaaniLogo size={16} animateDraw={false} />
          <span>{activeMeta.label}</span>
          <Orbit className="h-3 w-3 opacity-75" style={{ color: "var(--accent)" }} />
          <ChevronDown
            className={`h-3 w-3 opacity-60 [transition:transform_180ms_ease] ${
              popoverOpen ? "rotate-180" : ""
            }`}
            strokeWidth={1.8}
          />
        </button>
      </div>

      <AnimatePresence>
        {popoverOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="mt-2 rounded-2xl border p-4 backdrop-blur-2xl"
            style={{
              backgroundColor: "var(--popover-glass)",
              borderColor: "color-mix(in srgb, var(--accent) 42%, var(--border-subtle))",
              boxShadow:
                "var(--card-highlight), 0 24px 56px -14px rgba(0, 0, 0, 0.44), 0 0 32px -12px var(--accent-soft)",
            }}
          >
            <div className="mb-3 flex items-center justify-between px-1 text-[11px]">
              <span style={{ color: "var(--muted)" }}>Scroll or click along the Arc</span>
              <button
                type="button"
                onClick={() => {
                  setPopoverOpen(false);
                  onOpenNav();
                }}
                className="cursor-pointer rounded px-2 py-0.5 font-medium hover:bg-[var(--surface-2)]"
                style={{ color: "var(--accent)" }}
              >
                Show full bar
              </button>
            </div>
            <ArcSplitSwitcher
              activeTab={activeTab}
              stats={stats}
              onSelectTab={(next) => {
                onSelectTab(next);
                setPopoverOpen(false);
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
