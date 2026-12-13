import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  BookText,
  ChevronDown,
  History,
  Home,
  Palette,
  PanelLeftOpen,
  Settings,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { SPRING_SNAPPY } from "../../design/motion.js";
import type { NavTab } from "../NavigationRail.js";
import { VaaniLogo } from "../VaaniLogo.js";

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

interface ArcTabMeta {
  id: NavTab;
  label: string;
  headline: string;
  desc: string;
  icon: typeof Home;
}

const ARC_ITEMS: readonly ArcTabMeta[] = [
  {
    id: "home",
    label: "Studio",
    headline: "Voice Canvas",
    desc: "Speak naturally in 20 languages with live tone & script shaping.",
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
    desc: "Lock in custom names, Indian terms, and technical vocabulary.",
    icon: BookText,
  },
  {
    id: "styles",
    label: "Styles",
    headline: "Tone & App Rules",
    desc: "Switch writing tone and language automatically by active app.",
    icon: SlidersHorizontal,
  },
  {
    id: "settings",
    label: "Settings",
    headline: "Studio Controls",
    desc: "Customize themes, accent colors, WebGPU backdrops, and shortcuts.",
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
      <div className="flex h-12 w-full items-center justify-between gap-2 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3">
        <div className="relative flex items-center justify-center">
          <div
            className="h-6 w-6 rounded-full border-2"
            style={{
              borderColor: stats.isListening ? "var(--accent-2)" : "var(--accent)",
              boxShadow: `0 0 14px -2px ${stats.isListening ? stats.accent2 : stats.accentColor}`,
            }}
          />
          <div
            className="absolute h-2 w-2 rounded-full"
            style={{ backgroundColor: stats.isListening ? "var(--accent-2)" : "var(--accent)" }}
          />
        </div>
        <span className="font-mono-key truncate rounded border border-[var(--border-subtle)] bg-[var(--surface)]/70 px-1.5 py-0.5 text-[9px] opacity-80">
          {stats.hotkeyLabel}
        </span>
      </div>
    );
  }

  if (item.id === "history") {
    return (
      <div className="flex h-12 w-full flex-col justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2.5">
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: "var(--accent)" }} />
          <span className="h-1.5 flex-1 rounded-full bg-[var(--text)]/20" />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full opacity-50" style={{ backgroundColor: "var(--accent-2)" }} />
          <span className="h-1.5 w-3/4 rounded-full bg-[var(--text)]/15" />
        </div>
      </div>
    );
  }

  if (item.id === "dictionary") {
    return (
      <div className="flex h-12 w-full items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2.5 text-[10px]">
        <span className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 opacity-75">
          wani
        </span>
        <span style={{ color: "var(--accent)" }}>-&gt;</span>
        <span
          className="rounded border px-1.5 py-0.5 font-medium"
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
      <div className="flex h-12 w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2 text-[10px]">
        <span
          className="rounded-md border px-2 py-0.5 font-medium"
          style={{ borderColor: "var(--accent)", backgroundColor: "var(--accent-soft)" }}
        >
          Pro
        </span>
        <span className="rounded-md border border-[var(--border-subtle)] px-2 py-0.5 opacity-65">
          Casual
        </span>
        <span className="rounded-md border border-[var(--border-subtle)] px-2 py-0.5 opacity-65">
          Exact
        </span>
      </div>
    );
  }

  return (
    <div className="flex h-12 w-full items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] px-2.5 text-[10px]">
      <span className="flex items-center gap-1.5">
        <Palette className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
        <span className="truncate max-w-[96px]">{stats.presetLabel}</span>
      </span>
      <span className="flex items-center gap-1 opacity-75">
        <Sparkles className="h-3 w-3" style={{ color: "var(--accent-2)" }} />
        <span className="truncate max-w-[74px]">{stats.bgLabel}</span>
      </span>
    </div>
  );
}

interface ArcTabListProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  stats: ArcWorkspaceStats;
  variant?: "rail" | "split";
}

/**
 * Curved orbital navigation wheel inspired by React Bits Arc List:
 * titles turn smoothly along a convex semicircular spine beside a live preview card.
 */
export function ArcTabList({
  activeTab,
  onSelectTab,
  stats,
  variant = "rail",
}: ArcTabListProps) {
  const reducedMotion = useReducedMotion();
  const [hoveredTab, setHoveredTab] = useState<NavTab | null>(null);
  const wheelCooldownRef = useRef(0);

  const activeIndex = Math.max(
    0,
    ARC_ITEMS.findIndex((item) => item.id === activeTab),
  );
  const previewMeta =
    ARC_ITEMS.find((item) => item.id === (hoveredTab ?? activeTab)) ?? ARC_ITEMS[0]!;

  const isSplit = variant === "split";
  const boxHeight = isSplit ? 316 : 324;
  const centerY = boxHeight / 2;
  const stepY = isSplit ? 34 : 35;
  const arcApexX = isSplit ? 24 : 26;

  function handleWheel(event: React.WheelEvent<HTMLDivElement>) {
    if (Math.abs(event.deltaY) < 6) return;
    const now = performance.now();
    if (now - wheelCooldownRef.current < 140) return;
    wheelCooldownRef.current = now;

    const dir = event.deltaY > 0 ? 1 : -1;
    const nextIdx = Math.max(0, Math.min(ARC_ITEMS.length - 1, activeIndex + dir));
    const nextItem = ARC_ITEMS[nextIdx];
    if (nextItem && nextItem.id !== activeTab) {
      onSelectTab(nextItem.id);
    }
  }

  return (
    <div className={isSplit ? "flex items-center gap-4" : "flex flex-col gap-3"}>
      {/* Curved orbital title dial */}
      <div
        onWheel={handleWheel}
        onMouseLeave={() => setHoveredTab(null)}
        className={`relative select-none ${isSplit ? "w-[210px] shrink-0" : "w-full"}`}
        style={{ height: boxHeight }}
      >
        {/* SVG Arc Spine Guide */}
        <svg
          className="pointer-events-none absolute inset-y-0 left-0 h-full w-10 overflow-visible"
          viewBox={`0 0 40 ${boxHeight}`}
          aria-hidden="true"
        >
          <path
            d={`M 4 14 Q ${arcApexX} ${centerY} 4 ${boxHeight - 14}`}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="1.25"
            strokeDasharray="3 4"
          />
          <circle
            cx={14}
            cy={centerY}
            r="3.2"
            fill="var(--accent)"
            style={{ filter: "drop-shadow(0 0 6px var(--accent))" }}
          />
        </svg>

        <nav
          aria-label="Main navigation"
          className="relative h-full w-full"
        >
          {ARC_ITEMS.map((item, idx) => {
            const delta = idx - activeIndex;
            const absDelta = Math.abs(delta);
            const active = delta === 0;
            const hovered = hoveredTab === item.id;
            const Icon = item.icon;

            const y = centerY + delta * stepY - 16;
            const xCurve = Math.max(8, arcApexX - absDelta * absDelta * 2.1);
            const scale = active ? 1 : Math.max(0.84, 1 - absDelta * 0.045);
            const rotate = reducedMotion ? 0 : Math.max(-7, Math.min(7, delta * -1.8));
            const opacity = active ? 1 : hovered ? 0.96 : Math.max(0.56, 0.92 - absDelta * 0.11);

            return (
              <motion.button
                key={item.id}
                type="button"
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                onMouseEnter={() => setHoveredTab(item.id)}
                onClick={() => onSelectTab(item.id)}
                animate={{
                  x: hovered && !active ? xCurve + 5 : xCurve,
                  y,
                  scale: hovered && !active ? scale + 0.025 : scale,
                  rotate,
                  opacity,
                }}
                whileTap={{ scale: 0.96 }}
                transition={reducedMotion ? { duration: 0.05 } : SPRING_SNAPPY}
                className="vaani-btn-sheen flex h-[32px] w-[192px] cursor-pointer items-center justify-between rounded-xl border px-3 text-[13px] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  backgroundColor: active
                    ? "var(--accent-soft)"
                    : hovered
                      ? "var(--surface-2)"
                      : "transparent",
                  borderColor: active
                    ? "var(--accent)"
                    : hovered
                      ? "var(--border-subtle)"
                      : "transparent",
                  boxShadow: active
                    ? "0 8px 20px -10px var(--accent-glow), inset 0 1px 0 rgba(255,255,255,0.14)"
                    : undefined,
                  color: active || hovered ? "var(--text)" : "var(--muted)",
                  zIndex: active ? 5 : 4 - Math.min(3, absDelta),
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

                <span
                  className="font-mono-key text-[10px]"
                  style={{ color: active ? "var(--accent)" : "var(--muted)" }}
                >
                  {active ? "•" : ""}
                </span>
              </motion.button>
            );
          })}
        </nav>
      </div>

      {/* Synchronized preview card turning beside/below the Arc */}
      <div
        className={`rounded-xl border p-2.5 ${
          isSplit ? "w-[228px] space-y-2.5 bg-[var(--surface)]/80" : "w-full space-y-2 bg-[var(--surface-2)]/55"
        }`}
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={previewMeta.id}
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -5 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-2"
          >
            <ArcPreviewArtwork item={previewMeta} stats={stats} />
            <div className="space-y-0.5 px-0.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-medium">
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
              {isSplit && (
                <p className="text-[11px] leading-snug" style={{ color: "var(--muted)" }}>
                  {previewMeta.desc}
                </p>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

interface CollapsedArcLauncherProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenSidebar: () => void;
  stats: ArcWorkspaceStats;
}

/**
 * Ultra-compact top-left capsule visible only when the sidebar is closed:
 * lets the user restore the sidebar OR open the side-by-side Floating Arc Switcher.
 */
export function CollapsedArcLauncher({
  activeTab,
  onSelectTab,
  onOpenSidebar,
  stats,
}: CollapsedArcLauncherProps) {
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
    <div ref={rootRef} className="absolute top-5 left-6 z-20">
      <div
        className="vaani-glass inline-flex items-center rounded-full border p-0.5 shadow-sm"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open sidebar"
          title="Open sidebar (Ctrl+B)"
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full [transition:background-color_140ms_ease,color_140ms_ease] hover:bg-[var(--surface-2)]"
          style={{ color: "var(--muted)" }}
        >
          <PanelLeftOpen className="h-3.5 w-3.5" strokeWidth={1.7} />
        </button>

        <span className="h-3.5 w-px bg-[var(--border-subtle)]" />

        <button
          type="button"
          onClick={() => setPopoverOpen((prev) => !prev)}
          aria-label="Switch workspace tab"
          aria-expanded={popoverOpen}
          title="Switch tabs with Arc Switcher"
          className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium [transition:background-color_140ms_ease] hover:bg-[var(--surface-2)]"
          style={{ color: "var(--text)" }}
        >
          <VaaniLogo size={16} animateDraw={false} />
          <span>{activeMeta.label}</span>
          <ChevronDown
            className={`h-3 w-3 opacity-65 [transition:transform_180ms_ease] ${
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
            className="mt-2 rounded-2xl border p-3.5 backdrop-blur-2xl"
            style={{
              backgroundColor: "var(--popover-glass)",
              borderColor: "color-mix(in srgb, var(--accent) 40%, var(--border-subtle))",
              boxShadow:
                "var(--card-highlight), 0 24px 56px -14px rgba(0, 0, 0, 0.42), 0 0 32px -12px var(--accent-soft)",
            }}
          >
            <div className="mb-2 flex items-center justify-between px-1 text-[11px]">
              <span style={{ color: "var(--muted)" }}>Scroll or click to turn Arc</span>
              <button
                type="button"
                onClick={() => {
                  setPopoverOpen(false);
                  onOpenSidebar();
                }}
                className="cursor-pointer rounded px-1.5 py-0.5 font-medium hover:bg-[var(--surface-2)]"
                style={{ color: "var(--accent)" }}
              >
                Pin sidebar
              </button>
            </div>
            <ArcTabList
              variant="split"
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
