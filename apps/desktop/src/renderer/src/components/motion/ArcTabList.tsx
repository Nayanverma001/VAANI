import { useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  BookText,
  History,
  Home,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  SlidersHorizontal,
} from "lucide-react";
import { SPRING_BOUNCY } from "../../design/motion.js";

export type NavTab = "home" | "history" | "dictionary" | "styles" | "settings";

export interface ArcTabMeta {
  id: NavTab;
  label: string;
  icon: typeof Home;
}

export const ARC_ITEMS: readonly ArcTabMeta[] = [
  { id: "home", label: "Studio", icon: Home },
  { id: "history", label: "History", icon: History },
  { id: "dictionary", label: "Dictionary", icon: BookText },
  { id: "styles", label: "Styles", icon: SlidersHorizontal },
  { id: "settings", label: "Settings", icon: Settings },
];

interface VerticalArcSidebarProps {
  open: boolean;
  onToggleOpen: () => void;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

/**
 * Minimal middle-left vertical orbital Arc Scroll navigation dock:
 * centers cleanly on the left viewport edge without any overlay preview cards.
 */
export function VerticalArcSidebar({
  open,
  onToggleOpen,
  activeTab,
  onSelectTab,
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
              title="Open sidebar (Ctrl+B)"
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
            className="vaani-glass relative w-[192px] rounded-2xl border px-3 py-3"
            style={{
              borderColor: "var(--border-subtle)",
              boxShadow: "var(--card-highlight), 0 18px 40px -16px rgba(0, 0, 0, 0.25)",
            }}
          >
            {/* Compact header strip: close toggle */}
            <div className="mb-1.5 flex items-center justify-end">
              <button
                type="button"
                onClick={onToggleOpen}
                aria-label="Close sidebar"
                title="Collapse sidebar (Ctrl+B)"
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg border [transition:background-color_140ms_ease,border-color_140ms_ease] hover:border-[var(--accent)] hover:bg-[var(--surface-2)]"
                style={{ borderColor: "var(--border-subtle)", color: "var(--muted)" }}
              >
                <PanelLeftClose className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>
            </div>

            {/* Pure curved Arc List */}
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
                      className="flex h-8.5 w-[140px] cursor-pointer items-center justify-between rounded-xl border px-2.5 text-[12px] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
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
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  );
}
