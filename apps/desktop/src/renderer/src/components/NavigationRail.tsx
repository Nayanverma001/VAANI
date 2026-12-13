import { motion } from "motion/react";
import { Moon, Palette, PanelLeftClose, Sun } from "lucide-react";
import { formatHotkeyLabel } from "../design/format.js";
import { SPRING_SNAPPY } from "../design/motion.js";
import type { ThemePresetMeta } from "../design/theme.js";
import { ArcTabList, type ArcWorkspaceStats } from "./motion/ArcTabList.js";
import { VaaniLogo } from "./VaaniLogo.js";
import { WarmTooltip, WarmTooltipGroup } from "./react-bits/WarmTooltip.js";

export type NavTab = "home" | "history" | "dictionary" | "styles" | "settings";

interface NavigationRailProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onClose: () => void;
  resolvedTheme: "light" | "dark";
  activePreset: ThemePresetMeta;
  onToggleTheme: () => void;
  isListening: boolean;
  hotkey: string;
  stats: ArcWorkspaceStats;
}

export function NavigationRail({
  activeTab,
  onSelectTab,
  onClose,
  resolvedTheme,
  activePreset,
  onToggleTheme,
  isListening,
  hotkey,
  stats,
}: NavigationRailProps) {
  return (
    <WarmTooltipGroup delay={280} warmWindow={300}>
      <motion.aside
        initial={{ width: 0, opacity: 0 }}
        animate={{ width: 252, opacity: 1 }}
        exit={{ width: 0, opacity: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-20 h-full shrink-0 overflow-hidden border-r select-none"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex h-full w-[252px] flex-col justify-between px-3.5 py-4">
          <div className="space-y-4">
            {/* Header brand + sidebar close button */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onSelectTab("home")}
                aria-label="Vaani — Studio Home"
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-xl px-2 py-1.5 text-left [transition:transform_140ms_ease,background-color_150ms_ease] hover:bg-[var(--surface-2)]/70 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              >
                <VaaniLogo size={30} animateDraw />
                <span className="font-display text-lg font-normal tracking-wider">
                  Vaani
                </span>
                <span
                  className="ml-auto h-2 w-2 rounded-full"
                  title={isListening ? "Listening now" : "Ready"}
                  style={{
                    backgroundColor: isListening ? "var(--accent-2)" : "var(--accent)",
                    opacity: isListening ? 1 : 0.85,
                  }}
                />
              </button>

              <WarmTooltip content="Close sidebar (Ctrl+B)" side="right">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close sidebar"
                  className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border [transition:background-color_150ms_ease,border-color_150ms_ease,color_150ms_ease] hover:border-[var(--accent)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                  style={{
                    borderColor: "var(--border-subtle)",
                    color: "var(--muted)",
                  }}
                >
                  <PanelLeftClose className="h-3.5 w-3.5" strokeWidth={1.7} />
                </button>
              </WarmTooltip>
            </div>

            <div className="space-y-1.5">
              <div
                className="flex items-center justify-between px-2 text-xs font-medium"
                style={{ color: "var(--muted)" }}
              >
                <span>Workspace</span>
                <span className="text-[10px] opacity-70">Arc dial</span>
              </div>

              <ArcTabList
                variant="rail"
                activeTab={activeTab}
                onSelectTab={onSelectTab}
                stats={stats}
              />
            </div>
          </div>

          <div
            className="space-y-2 border-t pt-3"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <div
              className="flex items-center justify-between rounded-lg border px-2.5 py-2 text-xs"
              style={{
                backgroundColor: "var(--surface-2)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <span style={{ color: "var(--muted)" }}>Shortcut</span>
              <kbd className="font-mono-key text-[11px] font-medium">
                {formatHotkeyLabel(hotkey)}
              </kbd>
            </div>

            <WarmTooltip
              content={`Theme: ${activePreset.label} — click to switch`}
              side="right"
            >
              <motion.button
                type="button"
                onClick={onToggleTheme}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
                transition={SPRING_SNAPPY}
                aria-label="Toggle theme"
                className="vaani-btn-sheen flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 text-[13px] font-medium [transition:color_150ms_ease,background-color_150ms_ease,border-color_150ms_ease,box-shadow_200ms_ease] hover:border-[var(--accent)]/70 hover:shadow-[0_10px_22px_-6px_var(--accent-soft)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                style={{
                  backgroundColor: "var(--surface-2)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text)",
                }}
              >
                <span className="flex min-w-0 items-center gap-2">
                  {resolvedTheme === "dark" ? (
                    <Moon className="h-4 w-4 shrink-0" strokeWidth={1.5} style={{ color: "var(--accent)" }} />
                  ) : (
                    <Sun className="h-4 w-4 shrink-0" strokeWidth={1.5} style={{ color: "var(--accent)" }} />
                  )}
                  <span className="truncate">{activePreset.label}</span>
                </span>
                <Palette className="h-3.5 w-3.5 shrink-0 opacity-65" strokeWidth={1.5} />
              </motion.button>
            </WarmTooltip>
          </div>
        </div>
      </motion.aside>
    </WarmTooltipGroup>
  );
}
