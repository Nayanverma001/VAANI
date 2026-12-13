import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Orbit, Palette, PanelTopClose, Sparkles } from "lucide-react";
import type { ThemePresetMeta } from "../design/theme.js";
import { StatusMark } from "./react-bits/StatusMark.js";
import {
  ArcSplitSwitcher,
  HorizontalArcDock,
  type ArcWorkspaceStats,
  type NavTab,
} from "./motion/ArcTabList.js";
import { VaaniLogo } from "./VaaniLogo.js";

interface WorkspaceNavBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onClose: () => void;
  activePreset: ThemePresetMeta;
  onCycleTheme: () => void;
  bgLabel: string;
  onCycleBackground: () => void;
  statusLabel: string;
  isListening: boolean;
  isProcessing: boolean;
  hasError: boolean;
  stats: ArcWorkspaceStats;
}

/**
 * Full-bleed floating top header bar replacing the clunky left sidebar column.
 * Features a curved horizontal Arc Dock, a spacious split Arc Dial popover, quick theme/backdrop toggles,
 * and an explicit close button to reclaim full canvas height.
 */
export function WorkspaceNavBar({
  activeTab,
  onSelectTab,
  onClose,
  activePreset,
  onCycleTheme,
  bgLabel,
  onCycleBackground,
  statusLabel,
  isListening,
  isProcessing,
  hasError,
  stats,
}: WorkspaceNavBarProps) {
  const [arcDrawerOpen, setArcDrawerOpen] = useState(false);
  const drawerAnchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!arcDrawerOpen) return undefined;
    const onPointerDown = (event: MouseEvent) => {
      if (!drawerAnchorRef.current?.contains(event.target as Node | null)) {
        setArcDrawerOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setArcDrawerOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [arcDrawerOpen]);

  return (
    <motion.header
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 60, opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="relative z-30 shrink-0 select-none"
    >
      <div className="flex h-[60px] w-full items-center justify-between gap-3 px-5 lg:px-8">
        {/* Left: Compact Brand */}
        <button
          type="button"
          onClick={() => onSelectTab("home")}
          aria-label="Vaani — Studio Home"
          className="vaani-glass inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3 text-left [transition:transform_140ms_ease,border-color_150ms_ease] hover:-translate-y-0.5 hover:border-[var(--accent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <VaaniLogo size={20} animateDraw />
          <span className="font-display text-sm font-normal tracking-wider">Vaani</span>
        </button>

        {/* Center: Curved Horizontal Arc Dock + Optional Spacious Split Arc Switcher */}
        <div ref={drawerAnchorRef} className="relative flex items-center gap-1.5">
          <HorizontalArcDock activeTab={activeTab} onSelectTab={onSelectTab} />

          <button
            type="button"
            onClick={() => setArcDrawerOpen((prev) => !prev)}
            aria-label="Open Arc dial preview"
            aria-expanded={arcDrawerOpen}
            title="Arc Dial preview"
            className="vaani-glass inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border [transition:transform_140ms_ease,border-color_150ms_ease] hover:-translate-y-0.5 hover:border-[var(--accent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            style={{
              borderColor: arcDrawerOpen ? "var(--accent)" : "var(--border-subtle)",
              color: arcDrawerOpen ? "var(--accent)" : "var(--muted)",
            }}
          >
            <Orbit className="h-4 w-4" strokeWidth={1.7} />
          </button>

          <AnimatePresence>
            {arcDrawerOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="fixed top-[66px] left-1/2 z-50 -translate-x-1/2 rounded-2xl border p-4 backdrop-blur-2xl"
                style={{
                  backgroundColor: "var(--popover-glass)",
                  borderColor: "color-mix(in srgb, var(--accent) 42%, var(--border-subtle))",
                  boxShadow:
                    "var(--card-highlight), 0 24px 56px -14px rgba(0, 0, 0, 0.44), 0 0 32px -12px var(--accent-soft)",
                }}
              >
                <div className="mb-2.5 flex items-center justify-between px-1 text-[11px]">
                  <span style={{ color: "var(--muted)" }}>Scroll wheel or click along the Arc</span>
                  <span className="font-mono-key opacity-70">{stats.hotkeyLabel}</span>
                </div>
                <ArcSplitSwitcher
                  activeTab={activeTab}
                  stats={stats}
                  onSelectTab={(next) => {
                    onSelectTab(next);
                    setArcDrawerOpen(false);
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right: Quick Appearance Cyclers, Readiness Status, and Explicit Close Bar Button */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onCycleTheme}
            title="Switch visual theme palette"
            className="vaani-glass hidden h-8 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium [transition:transform_140ms_ease,border-color_150ms_ease] hover:-translate-y-0.5 hover:border-[var(--accent)] xl:inline-flex"
            style={{ borderColor: "var(--border-subtle)", color: "var(--text)" }}
          >
            <Palette className="h-3 w-3" strokeWidth={1.6} style={{ color: "var(--accent)" }} />
            <span>{activePreset.label}</span>
          </button>

          <button
            type="button"
            onClick={onCycleBackground}
            title="Switch animated backdrop"
            className="vaani-glass hidden h-8 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium [transition:transform_140ms_ease,border-color_150ms_ease] hover:-translate-y-0.5 hover:border-[var(--accent)] lg:inline-flex"
            style={{ borderColor: "var(--border-subtle)", color: "var(--text)" }}
          >
            <Sparkles className="h-3 w-3" strokeWidth={1.6} style={{ color: "var(--accent)" }} />
            <span>{bgLabel}</span>
          </button>

          <span
            className="vaani-glass hidden h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium sm:inline-flex"
            style={{
              borderColor: isListening ? "var(--accent-2)" : "var(--border-subtle)",
              color: "var(--text)",
            }}
          >
            <StatusMark
              status={hasError ? "failed" : isListening || isProcessing ? "running" : "done"}
              color={isListening ? "var(--accent-2)" : "var(--accent)"}
              doneColor="var(--accent)"
              errorColor="var(--danger)"
              size={11}
            />
            <span>{statusLabel}</span>
          </span>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation bar"
            title="Hide navigation bar to expand canvas (Ctrl+B)"
            className="vaani-glass inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium [transition:transform_140ms_ease,border-color_150ms_ease] hover:-translate-y-0.5 hover:border-[var(--accent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            style={{ borderColor: "var(--border-subtle)", color: "var(--muted)" }}
          >
            <PanelTopClose className="h-3.5 w-3.5" strokeWidth={1.7} />
            <span className="hidden md:inline">Hide</span>
          </button>
        </div>
      </div>
    </motion.header>
  );
}
