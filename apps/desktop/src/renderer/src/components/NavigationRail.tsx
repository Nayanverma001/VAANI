import { motion } from "motion/react";
import {
  BookText,
  History,
  Home,
  Moon,
  Palette,
  Settings,
  SlidersHorizontal,
  Sun,
} from "lucide-react";
import { formatHotkeyLabel } from "../design/format.js";
import { SPRING_SNAPPY } from "../design/motion.js";
import type { ThemePresetMeta } from "../design/theme.js";
import { VaaniLogo } from "./VaaniLogo.js";
import { WarmTooltip, WarmTooltipGroup } from "./react-bits/WarmTooltip.js";

export type NavTab = "home" | "history" | "dictionary" | "styles" | "settings";

interface NavigationRailProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  resolvedTheme: "light" | "dark";
  activePreset: ThemePresetMeta;
  onToggleTheme: () => void;
  isListening: boolean;
  hotkey: string;
}

const PRIMARY_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: typeof Home;
}> = [
  { id: "home", label: "Studio", icon: Home },
  { id: "history", label: "History", icon: History },
  { id: "dictionary", label: "Dictionary", icon: BookText },
  { id: "styles", label: "Styles", icon: SlidersHorizontal },
  { id: "settings", label: "Settings", icon: Settings },
];

export function NavigationRail({
  activeTab,
  onSelectTab,
  resolvedTheme,
  activePreset,
  onToggleTheme,
  isListening,
  hotkey,
}: NavigationRailProps) {
  const activeHighlight =
    resolvedTheme === "dark"
      ? "inset 0 1px 0 rgba(255,255,255,0.08)"
      : "inset 0 1px 0 rgba(255,255,255,0.85)";

  return (
    <WarmTooltipGroup delay={280} warmWindow={300}>
      <aside
        className="relative z-20 flex w-[72px] shrink-0 flex-col justify-between border-r px-2.5 py-5 select-none md:w-[228px] md:px-3.5"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => onSelectTab("home")}
            aria-label="Vaani — Studio Home"
            className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl px-1.5 py-1.5 text-left [transition:transform_140ms_ease,background-color_150ms_ease] hover:bg-[var(--surface-2)]/70 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] md:justify-start md:px-2"
          >
            <VaaniLogo size={32} animateDraw />
            <div className="hidden min-w-0 flex-1 items-baseline justify-between md:flex">
              <span className="font-display text-lg font-normal tracking-wider">
                Vaani
              </span>
              <span
                className="h-2 w-2 rounded-full"
                title={isListening ? "Listening now" : "Ready"}
                style={{
                  backgroundColor: isListening ? "var(--accent-2)" : "var(--accent)",
                  opacity: isListening ? 1 : 0.85,
                }}
              />
            </div>
          </button>

          <div className="space-y-1.5">
            <div
              className="hidden px-2.5 pb-1 text-xs font-medium md:block"
              style={{ color: "var(--muted)" }}
            >
              Workspace
            </div>

            <nav className="flex flex-col items-center gap-1 md:items-stretch" aria-label="Main navigation">
              {PRIMARY_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <WarmTooltip key={item.id} content={item.label} side="right">
                    <motion.button
                      type="button"
                      onClick={() => onSelectTab(item.id)}
                      whileHover={{ x: active ? 0 : 2 }}
                      whileTap={{ scale: 0.97 }}
                      transition={SPRING_SNAPPY}
                      aria-label={item.label}
                      aria-current={active ? "page" : undefined}
                      className="vaani-btn-sheen relative flex h-9 w-10 cursor-pointer items-center justify-center rounded-xl px-0 text-[13px] font-medium [transition:color_150ms_ease,background-color_150ms_ease,box-shadow_180ms_ease] hover:bg-[var(--surface-2)]/80 hover:text-[var(--text)] hover:shadow-[0_6px_16px_-8px_var(--accent-soft)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] md:w-full md:justify-between md:px-3"
                      style={{
                        color: active ? "var(--text)" : "var(--muted)",
                      }}
                    >
                      {active && (
                        <motion.span
                          layoutId="nav-active-pill"
                          transition={SPRING_SNAPPY}
                          className="absolute inset-0 rounded-lg border"
                          style={{
                            backgroundColor: "var(--surface-2)",
                            borderColor: "var(--border-subtle)",
                            boxShadow: activeHighlight,
                          }}
                        >
                          <span
                            className="absolute top-2 bottom-2 left-0 w-[2.5px] rounded-full"
                            style={{ backgroundColor: "var(--accent)" }}
                          />
                        </motion.span>
                      )}

                      <span className="relative z-10 flex items-center gap-2.5">
                        <Icon
                          className="h-4 w-4 shrink-0"
                          strokeWidth={1.6}
                          style={{ color: active ? "var(--accent)" : undefined }}
                        />
                        <span className="hidden md:inline">{item.label}</span>
                      </span>

                      {item.id === "home" && isListening && (
                        <span
                          className="relative z-10 hidden rounded px-1.5 py-0.5 text-[10px] font-medium md:inline"
                          style={{
                            backgroundColor: "var(--accent-2-soft)",
                            color: "var(--accent-2)",
                          }}
                        >
                          Live
                        </span>
                      )}
                    </motion.button>
                  </WarmTooltip>
                );
              })}
            </nav>
          </div>
        </div>

        <div
          className="space-y-2 border-t pt-3"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div
            className="hidden items-center justify-between rounded-lg border px-2.5 py-2 text-xs md:flex"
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
              className="vaani-btn-sheen flex h-9 w-10 cursor-pointer items-center justify-center rounded-xl border px-0 text-[13px] font-medium [transition:color_150ms_ease,background-color_150ms_ease,border-color_150ms_ease,box-shadow_200ms_ease] hover:border-[var(--accent)]/70 hover:shadow-[0_10px_22px_-6px_var(--accent-soft)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] md:w-full md:justify-between md:gap-2 md:px-3"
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
                <span className="hidden truncate md:inline">{activePreset.label}</span>
              </span>
              <Palette className="hidden h-3.5 w-3.5 shrink-0 opacity-65 md:inline" strokeWidth={1.5} />
            </motion.button>
          </WarmTooltip>
        </div>
      </aside>
    </WarmTooltipGroup>
  );
}
