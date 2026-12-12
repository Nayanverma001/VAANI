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
}

const PRIMARY_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: typeof Home;
}> = [
  { id: "home", label: "Home", icon: Home },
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
}: NavigationRailProps) {
  return (
    <WarmTooltipGroup delay={260} warmWindow={300}>
      <aside
        className="flex w-[72px] shrink-0 flex-col items-center justify-between border-r py-5 select-none"
        style={{
          backgroundColor: "var(--surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex flex-col items-center gap-6">
          <WarmTooltip content="Vaani" side="right">
            <button
              type="button"
              onClick={() => onSelectTab("home")}
              aria-label="Vaani — Home"
              className="group relative flex cursor-pointer flex-col items-center gap-1.5 focus:outline-none"
            >
              <VaaniLogo size={36} animateDraw />
              <span className="font-display text-xs font-medium tracking-tight opacity-85">
                Vaani
              </span>
            </button>
          </WarmTooltip>

          <nav className="flex flex-col items-center gap-1" aria-label="Main navigation">
            {PRIMARY_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <WarmTooltip key={item.id} content={item.label} side="right">
                  <motion.button
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING_SNAPPY}
                    aria-label={item.label}
                    aria-current={active ? "page" : undefined}
                    className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg [transition:color_150ms_ease,background-color_150ms_ease] hover:bg-[var(--surface-2)]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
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
                        }}
                      />
                    )}
                    <Icon className="relative z-10 h-4 w-4" strokeWidth={1.5} />
                    {item.id === "home" && isListening && (
                      <span
                        className="absolute top-2 right-2 z-20 h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: "var(--accent-2)" }}
                      />
                    )}
                    {item.id === "history" && historyCount > 0 && !active && (
                      <span
                        className="absolute top-2 right-2 z-20 h-1.5 w-1.5 rounded-full opacity-75"
                        style={{ backgroundColor: "var(--accent)" }}
                      />
                    )}
                  </motion.button>
                </WarmTooltip>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col items-center gap-2">
          <WarmTooltip content="Design system" side="right">
            <motion.button
              type="button"
              onClick={() => onSelectTab("design")}
              whileTap={{ scale: 0.97 }}
              transition={SPRING_SNAPPY}
              aria-label="Design System"
              className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg [transition:color_150ms_ease,background-color_150ms_ease] hover:bg-[var(--surface-2)]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              style={{
                color: activeTab === "design" ? "var(--accent)" : "var(--muted)",
                backgroundColor: activeTab === "design" ? "var(--accent-soft)" : "transparent",
              }}
            >
              <Palette className="h-4 w-4" strokeWidth={1.5} />
            </motion.button>
          </WarmTooltip>

          <WarmTooltip
            content={resolvedTheme === "dark" ? "Khadi Paper light" : "Warm Obsidian dark"}
            side="right"
          >
            <motion.button
              type="button"
              onClick={onToggleTheme}
              whileTap={{ scale: 0.97 }}
              transition={SPRING_SNAPPY}
              aria-label="Toggle theme"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border [transition:color_150ms_ease,background-color_150ms_ease] hover:text-[var(--text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              style={{
                backgroundColor: "var(--surface-2)",
                borderColor: "var(--border-subtle)",
                color: "var(--muted)",
              }}
            >
              {resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={1.5} />
              )}
            </motion.button>
          </WarmTooltip>
        </div>
      </aside>
    </WarmTooltipGroup>
  );
}
