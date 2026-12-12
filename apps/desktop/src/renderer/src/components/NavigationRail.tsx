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
    <aside
      className="flex w-[74px] shrink-0 flex-col items-center justify-between border-r py-5 select-none"
      style={{
        backgroundColor: "var(--surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      {/* Top animated Vaani mark */}
      <div className="flex flex-col items-center gap-6">
        <button
          type="button"
          onClick={() => onSelectTab("home")}
          title="Vaani — Home"
          className="group relative flex flex-col items-center gap-1 focus:outline-none"
        >
          <motion.div whileHover={{ scale: 1.06 }} transition={SPRING_SNAPPY}>
            <VaaniLogo size={38} animateDraw />
          </motion.div>
          <span className="font-display text-[11px] font-semibold tracking-tight opacity-85">
            Vaani
          </span>
        </button>

        {/* Main navigation items */}
        <nav className="flex flex-col items-center gap-2" aria-label="Main navigation">
          {PRIMARY_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                whileHover={{ scale: 1.07 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_SNAPPY}
                title={item.label}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className="relative flex h-11 w-11 items-center justify-center rounded-xl transition-colors focus:outline-none"
                style={{
                  color: active ? "var(--text)" : "var(--muted)",
                }}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-xl border"
                    style={{
                      backgroundColor: "var(--surface-2)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                )}
                <Icon className="relative z-10 h-[18px] w-[18px]" />
                {item.id === "home" && isListening && (
                  <span
                    className="absolute top-2 right-2 z-20 h-2 w-2 rounded-full"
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
            );
          })}
        </nav>
      </div>

      {/* Bottom Design System route & Light/Dark switch */}
      <div className="flex flex-col items-center gap-2">
        <motion.button
          type="button"
          onClick={() => onSelectTab("design")}
          whileHover={{ scale: 1.07 }}
          whileTap={{ scale: 0.96 }}
          transition={SPRING_SNAPPY}
          title="Design System (/design)"
          aria-label="Design System"
          className="relative flex h-10 w-10 items-center justify-center rounded-xl"
          style={{
            color: activeTab === "design" ? "var(--accent)" : "var(--muted)",
            backgroundColor: activeTab === "design" ? "var(--accent-soft)" : "transparent",
          }}
        >
          <Palette className="h-[17px] w-[17px]" />
        </motion.button>

        <motion.button
          type="button"
          onClick={onToggleTheme}
          whileHover={{ scale: 1.07 }}
          whileTap={{ scale: 0.96 }}
          transition={SPRING_SNAPPY}
          title={resolvedTheme === "dark" ? "Switch to Warm Paper Light" : "Switch to Warm Obsidian Dark"}
          aria-label="Toggle theme"
          className="flex h-10 w-10 items-center justify-center rounded-xl border"
          style={{
            backgroundColor: "var(--surface-2)",
            borderColor: "var(--border-subtle)",
            color: "var(--muted)",
          }}
        >
          {resolvedTheme === "dark" ? (
            <Sun className="h-[17px] w-[17px]" />
          ) : (
            <Moon className="h-[17px] w-[17px]" />
          )}
        </motion.button>
      </div>
    </aside>
  );
}
