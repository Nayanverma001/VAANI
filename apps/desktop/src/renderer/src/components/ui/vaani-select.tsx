import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";
import { SPRING_SNAPPY, UNSLOP_EASE } from "../../design/motion.js";

export interface VaaniSelectOption {
  value: string;
  label: string;
  hint?: string;
  disabled?: boolean;
}

interface VaaniSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: readonly VaaniSelectOption[];
  ariaLabel?: string;
  disabled?: boolean;
  size?: "sm" | "md";
  minMenuWidth?: number;
  placeholder?: string;
  className?: string;
}

interface MenuCoords {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  placement: "top" | "bottom";
  maxHeight: number;
}

/**
 * Custom frosted-glass select menu replacing browser-native OS `<select>` popups
 * with Vaani Obsidian/Slate styling, Signal Crimson active indicators, and spring motion.
 */
export function VaaniSelect({
  value,
  onValueChange,
  options,
  ariaLabel,
  disabled = false,
  size = "md",
  minMenuWidth = 0,
  placeholder = "Select option",
  className = "",
}: VaaniSelectProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listboxId = useId();

  const selectedIndex = options.findIndex((opt) => opt.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openTop = spaceBelow < 210 && spaceAbove > spaceBelow;
    const width = Math.min(
      window.innerWidth - 16,
      Math.max(rect.width, minMenuWidth)
    );
    const left = Math.min(
      window.innerWidth - width - 8,
      Math.max(8, rect.left)
    );
    const maxHeight = Math.max(130, Math.min(272, (openTop ? spaceAbove : spaceBelow) - 6));

    setCoords(
      openTop
        ? {
            left,
            width,
            bottom: window.innerHeight - rect.top + 6,
            placement: "top",
            maxHeight,
          }
        : {
            left,
            width,
            top: rect.bottom + 6,
            placement: "bottom",
            maxHeight,
          }
    );
  }, [minMenuWidth]);

  useLayoutEffect(() => {
    if (!open) return undefined;
    updatePosition();
    setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);

    const handleReposition = () => updatePosition();
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    return () => {
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open, selectedIndex, updatePosition]);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  useEffect(() => {
    if (open && highlightedIndex >= 0) {
      optionRefs.current[highlightedIndex]?.scrollIntoView({ block: "nearest" });
    }
  }, [open, highlightedIndex]);

  function findEnabledIndex(start: number, step: 1 | -1): number {
    if (options.length === 0) return -1;
    let idx = start;
    for (let count = 0; count < options.length; count++) {
      idx = (idx + step + options.length) % options.length;
      if (!options[idx]?.disabled) return idx;
    }
    return -1;
  }

  function handleSelect(option: VaaniSelectOption) {
    if (option.disabled) return;
    onValueChange(option.value);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setHighlightedIndex((prev) => findEnabledIndex(prev < 0 ? -1 : prev, 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setHighlightedIndex((prev) => findEnabledIndex(prev < 0 ? 0 : prev, -1));
    } else if (event.key === "Enter" || event.key === " ") {
      if (open && highlightedIndex >= 0 && options[highlightedIndex]) {
        event.preventDefault();
        handleSelect(options[highlightedIndex]);
      }
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  }

  const sizeClass =
    size === "sm"
      ? "h-8 rounded-lg px-2.5 py-1 text-xs"
      : "h-9 rounded-xl px-3 py-2 text-xs";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-controls={listboxId}
        aria-expanded={open}
        aria-haspopup="listbox"
        disabled={disabled}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        onKeyDown={handleKeyDown}
        className={`vaani-btn-sheen group/sel relative inline-flex cursor-pointer items-center justify-between gap-2 border text-left font-medium outline-none [transition:transform_160ms_cubic-bezier(0.22,1,0.36,1),border-color_160ms_ease,box-shadow_200ms_ease,background_160ms_ease] hover:-translate-y-[1px] hover:border-[var(--accent)]/80 hover:shadow-[0_10px_22px_-8px_var(--accent-soft)] active:scale-[0.985] focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:pointer-events-none disabled:opacity-45 ${sizeClass} ${className}`}
        style={{
          background:
            "linear-gradient(180deg, var(--surface-2) 0%, var(--surface) 100%)",
          borderColor: open ? "var(--accent)" : "var(--border-subtle)",
          boxShadow: open
            ? "inset 0 1px 0 rgba(255,255,255,0.14), 0 0 0 2px var(--accent-soft), 0 12px 26px -8px var(--accent-soft)"
            : "inset 0 1px 0 rgba(255,255,255,0.09)",
          color: "var(--text)",
        }}
      >
        <span className="min-w-0 truncate">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={SPRING_SNAPPY}
          className="inline-flex shrink-0 items-center"
        >
          <ChevronDown
            className="h-3.5 w-3.5 opacity-70 [transition:color_150ms_ease,opacity_150ms_ease] group-hover/sel:opacity-100"
            style={{ color: open ? "var(--accent)" : "var(--muted)" }}
            strokeWidth={1.75}
          />
        </motion.span>
      </button>

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {open && coords && (
              <motion.div
                ref={menuRef}
                id={listboxId}
                role="listbox"
                aria-label={ariaLabel}
                initial={{
                  opacity: 0,
                  y: coords.placement === "bottom" ? -8 : 8,
                  scale: 0.96,
                  filter: "blur(6px)",
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  filter: "blur(0px)",
                }}
                exit={{
                  opacity: 0,
                  y: coords.placement === "bottom" ? -6 : 6,
                  scale: 0.97,
                  filter: "blur(4px)",
                }}
                transition={{ duration: 0.18, ease: UNSLOP_EASE }}
                className="fixed z-[120] overflow-hidden rounded-2xl border p-1.5 backdrop-blur-2xl"
                style={{
                  left: coords.left,
                  width: coords.width,
                  top: coords.top,
                  bottom: coords.bottom,
                  backgroundColor: "var(--popover-glass)",
                  borderColor: "rgba(244, 63, 94, 0.48)",
                  boxShadow:
                    "var(--card-highlight), 0 24px 52px -12px rgba(0, 0, 0, 0.82), 0 0 28px -8px var(--accent-soft)",
                }}
              >
                <div
                  className="overflow-y-auto pr-0.5 space-y-0.5"
                  style={{ maxHeight: coords.maxHeight }}
                >
                  {options.map((opt, idx) => {
                    const selected = opt.value === value;
                    const highlighted = idx === highlightedIndex;
                    return (
                      <button
                        key={opt.value}
                        ref={(el) => {
                          optionRefs.current[idx] = el;
                        }}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        disabled={opt.disabled}
                        onMouseEnter={() => setHighlightedIndex(idx)}
                        onClick={() => handleSelect(opt)}
                        className="vaani-btn-sheen relative flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-[13px] [transition:transform_140ms_cubic-bezier(0.22,1,0.36,1),background_140ms_ease,color_140ms_ease] hover:translate-x-[2px] disabled:pointer-events-none disabled:opacity-40"
                        style={{
                          background: selected
                            ? "linear-gradient(90deg, var(--accent-soft) 0%, transparent 100%)"
                            : highlighted
                              ? "var(--surface-2)"
                              : "transparent",
                          color: selected ? "var(--text)" : "var(--text)",
                        }}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full [transition:transform_140ms_ease,opacity_140ms_ease]"
                            style={{
                              backgroundColor: selected ? "var(--accent)" : "var(--muted)",
                              opacity: selected ? 1 : highlighted ? 0.65 : 0.2,
                              transform: selected ? "scale(1.25)" : "scale(1)",
                            }}
                          />
                          <span className="truncate">{opt.label}</span>
                        </span>

                        {selected && (
                          <Check
                            className="h-3.5 w-3.5 shrink-0"
                            style={{ color: "var(--accent)" }}
                            strokeWidth={2}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
