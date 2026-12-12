import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";

export type RubberSegmentSize = "sm" | "md" | "lg";
export type RubberSegmentItem =
  | string
  | { value: string; label: ReactNode; icon?: ReactNode; disabled?: boolean };

export interface RubberSegmentProps {
  items: RubberSegmentItem[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string, index: number) => void;
  trackColor?: string;
  thumbColor?: string;
  textColor?: string;
  activeTextColor?: string;
  size?: RubberSegmentSize;
  radius?: number;
  inset?: number;
  equalSlots?: boolean;
  speed?: number;
  draggable?: boolean;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}

type Slot = { l: number; r: number };
type Drag = {
  id: number;
  x0: number;
  slot: number;
  onThumb: boolean;
  live: boolean;
  offset: number;
  w: number;
};

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];
const DEADZONE = 4;
const SLOP = 10;
const SIZES: Record<RubberSegmentSize, { height: number; font: number; pad: number; min: number }> = {
  sm: { height: 32, font: 12, pad: 12, min: 40 },
  md: { height: 36, font: 13, pad: 14, min: 48 },
  lg: { height: 40, font: 14, pad: 16, min: 52 },
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const nearestSlot = (slots: Slot[], x: number) => {
  if (slots.length === 0) return 0;
  let best = 0;
  for (let i = 1; i < slots.length; i++) {
    const slot = slots[i];
    const bestSlot = slots[best];
    if (!slot || !bestSlot) continue;
    if (
      Math.abs((slot.l + slot.r) / 2 - x) <
      Math.abs((bestSlot.l + bestSlot.r) / 2 - x)
    ) {
      best = i;
    }
  }
  return best;
};

/**
 * Adapted from React Bits RubberSegment (MIT + Commons Clause v1.0) using Vaani hairline surfaces
 * and non-bouncy unslop easing (`[0.22, 1, 0.36, 1]`).
 */
export function RubberSegment({
  items,
  value,
  defaultValue,
  onChange,
  trackColor = "var(--surface-2)",
  thumbColor = "var(--surface)",
  textColor = "var(--muted)",
  activeTextColor = "var(--text)",
  size = "sm",
  radius = 10,
  inset = 3,
  equalSlots = true,
  speed = 1,
  draggable = true,
  disabled = false,
  className = "",
  "aria-label": ariaLabel = "Segmented control",
}: RubberSegmentProps) {
  const list = items.map((item) =>
    typeof item === "string" ? { value: item, label: item, disabled: false } : item
  );
  const [inner, setInner] = useState<string | undefined>(defaultValue ?? list[0]?.value);
  const current = value !== undefined ? value : inner;
  const index = Math.max(
    0,
    list.findIndex((item) => item.value === current)
  );
  const reduce = useReducedMotion();

  const trackRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const slots = useRef<Slot[]>([]);
  const box = useRef<DOMRect | null>(null);
  const committed = useRef(index);
  const drag = useRef<Drag | null>(null);

  const edgeL = useMotionValue(0);
  const edgeR = useMotionValue(0);
  const innerW = useMotionValue(0);
  const thumbRadius = Math.max(4, radius - inset);
  const clipPath = useTransform(
    () =>
      `inset(0 ${Math.max(0, innerW.get() - edgeR.get())}px 0 ${Math.max(0, edgeL.get())}px round ${thumbRadius}px)`
  );

  const jumpTo = (i: number) => {
    const s = slots.current[i];
    if (!s) return;
    edgeL.jump(s.l);
    edgeR.jump(s.r);
  };

  const glideTo = (i: number) => {
    const s = slots.current[i];
    if (!s) return;
    if (reduce) {
      jumpTo(i);
      return;
    }
    const transition = { duration: 0.16 / speed, ease: EASE_OUT };
    animate(edgeL, s.l, transition);
    animate(edgeR, s.r, transition);
  };

  const measure = () => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    box.current = rect;
    slots.current = list.map((_, i) => {
      const el = itemRefs.current[i];
      if (!el) return { l: 0, r: 0 };
      const r = el.getBoundingClientRect();
      return { l: r.left - rect.left - inset, r: r.right - rect.left - inset };
    });
    innerW.set(rect.width - inset * 2);
    jumpTo(committed.current);
  };

  const listKey = list.map((item) => item.value).join("|");
  useLayoutEffect(() => {
    measure();
    const observer = new ResizeObserver(measure);
    if (trackRef.current) observer.observe(trackRef.current);
    if (typeof document !== "undefined" && document.fonts) {
      void document.fonts.ready.then(measure);
    }
    return () => observer.disconnect();
  }, [listKey, size, inset, equalSlots]);

  useEffect(() => {
    if (!drag.current && committed.current !== index) {
      committed.current = index;
      glideTo(index);
    }
  });

  useEffect(
    () => () => {
      edgeL.stop();
      edgeR.stop();
    },
    [edgeL, edgeR]
  );

  const commit = (i: number) => {
    const targetItem = list[i];
    if (!targetItem || targetItem.disabled) return;
    committed.current = i;
    if (i === index) return;
    if (value === undefined) setInner(targetItem.value);
    onChange?.(targetItem.value, i);
  };

  const localX = (e: { clientX: number }) => e.clientX - (box.current ? box.current.left : 0) - inset;

  const handlePointerDown = (e: ReactPointerEvent<HTMLButtonElement>, i: number) => {
    if (disabled || list[i]?.disabled || drag.current || e.button !== 0) return;
    box.current = trackRef.current?.getBoundingClientRect() ?? null;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore pointer capture unavailable */
    }
    const x = localX(e);
    const onThumb = draggable && x >= edgeL.get() && x <= edgeR.get();
    drag.current = {
      id: e.pointerId,
      x0: x,
      slot: i,
      onThumb,
      live: false,
      offset: 0,
      w: 0,
    };
    if (onThumb) {
      edgeL.stop();
      edgeR.stop();
    } else if (!reduce) {
      e.currentTarget.dataset.pressed = "";
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id || !d.onThumb) return;
    const x = localX(e);
    if (!d.live) {
      if (Math.abs(x - d.x0) < DEADZONE) return;
      d.live = true;
      d.offset = x - edgeL.get();
      d.w = edgeR.get() - edgeL.get();
      if (trackRef.current) trackRef.current.dataset.held = "";
    }
    const width = innerW.get();
    const c = clamp(x - d.offset, 0, Math.max(0, width - d.w));
    edgeL.set(c);
    edgeR.set(c + d.w);
  };

  const release = () => {
    const d = drag.current as Drag;
    drag.current = null;
    if (trackRef.current) delete trackRef.current.dataset.held;
    const el = itemRefs.current[d.slot];
    if (el) delete el.dataset.pressed;
    return d;
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    release();
    const x = localX(e);
    if (!d.live) {
      if (Math.abs(x - d.x0) <= SLOP && d.slot !== committed.current) {
        commit(d.slot);
        glideTo(d.slot);
      }
      return;
    }
    const to = nearestSlot(slots.current, (edgeL.get() + edgeR.get()) / 2);
    if (list[to]?.disabled) {
      glideTo(committed.current);
      return;
    }
    commit(to);
    glideTo(to);
  };

  const handlePointerCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    release();
    if (d.live) glideTo(committed.current);
  };

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    const last = list.length - 1;
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = Math.min(last, index + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = Math.max(0, index - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    if (next === null || next === index || list[next]?.disabled) return;
    e.preventDefault();
    commit(next);
    glideTo(next);
    itemRefs.current[next]?.focus();
  };

  const preset = SIZES[size] || SIZES.sm;

  return (
    <div
      ref={trackRef}
      role="radiogroup"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      data-equal={equalSlots ? "" : undefined}
      data-draggable={draggable && !disabled ? "" : undefined}
      className={`group relative inline-grid grid-flow-col auto-cols-auto align-middle select-none touch-pan-y border p-[var(--rs-inset)] rounded-[var(--rs-radius)] [background:var(--rs-track)] border-[var(--border-subtle)] data-[equal]:auto-cols-[minmax(0,1fr)] data-[held]:cursor-grabbing aria-disabled:pointer-events-none aria-disabled:opacity-50${className ? ` ${className}` : ""}`}
      style={
        {
          "--rs-track": trackColor,
          "--rs-thumb": thumbColor,
          "--rs-ink": textColor,
          "--rs-ink-active": activeTextColor,
          "--rs-radius": `${radius}px`,
          "--rs-inset": `${inset}px`,
          "--rs-thumb-radius": `${thumbRadius}px`,
          "--rs-h": `${preset.height}px`,
          "--rs-font": `${preset.font}px`,
          "--rs-pad": `${preset.pad}px`,
          "--rs-min": `${preset.min}px`,
        } as CSSProperties
      }
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={handlePointerCancel}
    >
      {list.map((item, i) => (
        <button
          key={item.value}
          ref={(el) => {
            itemRefs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={i === index}
          tabIndex={i === index ? 0 : -1}
          disabled={disabled || item.disabled}
          className="inline-flex h-[calc(var(--rs-h)-var(--rs-inset)*2)] min-w-[var(--rs-min)] items-center justify-center gap-1.5 m-0 border-0 bg-transparent px-[var(--rs-pad)] py-0 rounded-[var(--rs-thumb-radius)] text-[length:var(--rs-font)] font-medium leading-none whitespace-nowrap outline-none [transition:color_150ms_ease,background-color_150ms_ease,opacity_150ms_ease,transform_140ms_cubic-bezier(0.22,1,0.36,1)] cursor-pointer [color:var(--rs-ink)] disabled:cursor-not-allowed disabled:opacity-40 aria-checked:cursor-default data-[pressed]:[transform:scale(0.98)] focus-visible:ring-2 focus-visible:ring-[var(--ring)] hover:bg-[var(--surface)]/45 hover:[color:var(--text)]"
          onPointerDown={(e) => handlePointerDown(e, i)}
          onKeyDown={handleKeyDown}
        >
          {item.icon}
          {item.label}
        </button>
      ))}
      <motion.div
        className="pointer-events-none absolute inset-[var(--rs-inset)] grid grid-flow-col auto-cols-auto group-data-[equal]:auto-cols-[minmax(0,1fr)] [background:var(--rs-thumb)] [color:var(--rs-ink-active)] [box-shadow:inset_0_0_0_1px_var(--border-subtle)]"
        aria-hidden="true"
        style={{ clipPath }}
      >
        {list.map((item) => (
          <span
            key={item.value}
            className="inline-flex h-[calc(var(--rs-h)-var(--rs-inset)*2)] min-w-[var(--rs-min)] items-center justify-center gap-1.5 m-0 border-0 bg-transparent px-[var(--rs-pad)] py-0 rounded-[var(--rs-thumb-radius)] text-[length:var(--rs-font)] font-medium leading-none whitespace-nowrap [color:inherit]"
          >
            {item.icon}
            {item.label}
          </span>
        ))}
      </motion.div>
    </div>
  );
}
