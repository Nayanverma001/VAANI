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
import { VaaniLogo } from "./VaaniLogo.js";
import { WarmTooltip, WarmTooltipGroup } from "./react-bits/WarmTooltip.js";

export type NavTab =
  | "home"
  | "history"
  | "dictionary"
  | "styles"
  | "settings"
  | "design";

interface NavigationRailProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  resolvedTheme: "light" | "dark";
  onToggleTheme: () => void;
  isListening: boolean;
  historyCount: number;
  dictionaryCount: number;
  rulesCount: number;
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
  onToggleTheme,
  isListening,
  historyCount,
  dictionaryCount,
  rulesCount,
  hotkey,
}: NavigationRailProps) {
  const activeHighlight =
    resolvedTheme === "dark"
      ? "inset 0 1px 0 rgba(255,255,255,0.08)"
      : "inset 0 1px 0 rgba(255,255,255,0.85)";

  function countFor(id: NavTab): number | null {
    if (id === "history") return historyCount;
    if (id === "dictionary") return dictionaryCount;
    if (id === "styles") return rulesCount;
    return null;
  }

  return (
    <WarmTooltipGroup delay={280} warmWindow={300}>
      <aside
        className="flex w-[72px] shrink-0 flex-col justify-between border-r px-2.5 py-5 select-none md:w-[228px] md:px-3.5"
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
            className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-lg px-1 py-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] md:justify-start md:px-2"
          >
            <VaaniLogo size={32} animateDraw />
            <div className="hidden min-w-0 flex-1 items-baseline justify-between md:flex">
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-sm font-semibold tracking-tight">
                  Vaani
                </span>
                <span className="text-[11px]" style={{ color: "var(--muted)" }}>
                  वाणी
                </span>
              </div>
              <span
                className="h-2 w-2 rounded-full"
                title={isListening ? "Listening now" : "Ready"}
                style={{
                  backgroundColor: isListening ? "var(--accent-2)" : "var(--accent)",
                  opacity: isListening ? 1 : 0.75,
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
                const count = countFor(item.id);
                return (
                  <WarmTooltip key={item.id} content={item.label} side="right">
                    <motion.button
                      type="button"
                      onClick={() => onSelectTab(item.id)}
                      whileTap={{ scale: 0.98 }}
                      transition={SPRING_SNAPPY}
                      aria-label={item.label}
                      aria-current={active ? "page" : undefined}
                      className="relative flex h-9 w-10 cursor-pointer items-center justify-center rounded-lg px-0 text-[13px] font-medium [transition:color_150ms_ease,background-color_150ms_ease] hover:bg-[var(--surface-2)]/65 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] md:w-full md:justify-between md:px-2.5"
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
                        />
                      )}

                      <span className="relative z-10 flex items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                        <span className="hidden md:inline">{item.label}</span>
                      </span>

                      <span className="relative z-10 hidden items-center md:flex">
                        {item.id === "home" && isListening ? (
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] font-medium"
                            style={{
                              backgroundColor: "var(--accent-2-soft)",
                              color: "var(--accent-2)",
                            }}
                          >
                            Live
                          </span>
                        ) : count !== null ? (
                          <span
                            className="font-mono-key text-[11px] tabular-nums"
                            style={{ color: active ? "var(--text)" : "var(--muted)" }}
                          >
                            {count}
                          </span>
                        ) : null}
                      </span>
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
            className="hidden items-center justify-between rounded-lg px-2.5 py-2 text-xs md:flex"
            style={{ backgroundColor: "var(--surface-2)" }}
          >
            <span style={{ color: "var(--muted)" }}>Shortcut</span>
            <kbd className="font-mono-key text-[11px] font-medium">
              {formatHotkeyLabel(hotkey)}
            </kbd>
          </div>

          <WarmTooltip content="Design system" side="right">
            <motion.button
              type="button"
              onClick={() => onSelectTab("design")}
              whileTap={{ scale: 0.98 }}
              transition={SPRING_SNAPPY}
              aria-label="Design System"
              className="flex h-9 w-10 cursor-pointer items-center justify-center rounded-lg px-0 text-[13px] font-medium [transition:color_150ms_ease,background-color_150ms_ease] hover:bg-[var(--surface-2)]/65 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] md:w-full md:justify-start md:gap-2.5 md:px-2.5"
              style={{
                color: activeTab === "design" ? "var(--accent)" : "var(--muted)",
                backgroundColor: activeTab === "design" ? "var(--accent-soft)" : "transparent",
              }}
            >
              <Palette className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span className="hidden md:inline">Design system</span>
            </motion.button>
          </WarmTooltip>

          <WarmTooltip
            content={resolvedTheme === "dark" ? "Khadi Paper light" : "Warm Obsidian dark"}
            side="right"
          >
            <motion.button
              type="button"
              onClick={onToggleTheme}
              whileTap={{ scale: 0.98 }}
              transition={SPRING_SNAPPY}
              aria-label="Toggle theme"
              className="flex h-9 w-10 cursor-pointer items-center justify-center rounded-lg border px-0 text-[13px] font-medium [transition:color_150ms_ease,background-color_150ms_ease] hover:text-[var(--text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] md:w-full md:justify-start md:gap-2.5 md:px-2.5"
              style={{
                backgroundColor: "var(--surface-2)",
                borderColor: "var(--border-subtle)",
                color: "var(--text)",
              }}
            >
              {resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              ) : (
                <Moon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              )}
              <span className="hidden md:inline">
                {resolvedTheme === "dark" ? "Light paper" : "Obsidian dark"}
              </span>
            </motion.button>
          </WarmTooltip>
        </div>
      </aside>
    </WarmTooltipGroup>
  );
}
