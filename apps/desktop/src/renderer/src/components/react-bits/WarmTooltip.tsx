import {
  cloneElement,
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionStyle,
  type Variants,
} from "motion/react";

export type WarmTooltipSide = "top" | "bottom" | "left" | "right";
export type WarmTooltipSize = "sm" | "md" | "lg";

export interface WarmTooltipGroupProps {
  delay?: number;
  warmWindow?: number;
  travel?: number;
  onWarmChange?: (warm: boolean) => void;
  children?: ReactNode;
}

export interface WarmTooltipGroupHandle {
  reset: () => void;
}

export interface WarmTooltipProps {
  content: ReactNode;
  shortcut?: ReactNode;
  children: ReactElement<Record<string, unknown>>;
  side?: WarmTooltipSide;
  delay?: number;
  warmWindow?: number;
  surfaceColor?: string;
  inkColor?: string;
  size?: WarmTooltipSize;
  radius?: number;
  gap?: number;
  arrow?: boolean;
  popDuration?: number;
  popScale?: number;
  disabled?: boolean;
  className?: string;
}

type Phase = "closed" | "open" | "closing";
type Mode = "cold" | "warm" | "instant";
type Timer = ReturnType<typeof setTimeout> | undefined;
type Swap = { dir: number; across: boolean };

interface Payload {
  id: string;
  trigger: HTMLElement;
  content: ReactNode;
  shortcut?: ReactNode;
  side: WarmTooltipSide;
  gap: number;
  arrow: boolean;
  surfaceColor: string;
  inkColor: string;
  radius: number;
  font: number;
  px: number;
  py: number;
  popDuration: number;
  popScale: number;
  warmWindow: number;
}

interface GroupState {
  state: Phase;
  current: Payload | null;
  mode: Mode | "move";
  instant: boolean;
  warmUntil: number;
  warm: boolean;
  swap: Swap;
  closeTimer: Timer;
  leaveTimer: Timer;
  warmTimer: Timer;
}

interface GroupApi {
  id: string;
  delay: number;
  warmWindow: number;
  activeId: string | null;
  isWarm: () => boolean;
  show: (payload: Payload, mode: Mode) => void;
  hide: (tooltipId: string, instant?: boolean) => void;
  reset: () => void;
}

interface TriggerState {
  open: Timer;
}

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];
const SIGN: Record<WarmTooltipSide, number> = { top: 1, bottom: -1, left: -1, right: 1 };
const ORIGIN: Record<WarmTooltipSide, string> = {
  top: "center bottom",
  bottom: "center top",
  left: "right center",
  right: "left center",
};
const SIZES: Record<WarmTooltipSize, { font: number; px: number; py: number }> = {
  sm: { font: 12, px: 8, py: 4 },
  md: { font: 12, px: 10, py: 6 },
  lg: { font: 13, px: 12, py: 6 },
};
const MARGIN = 8;
const SWAP = 0.14;
const SWAP_SHIFT = 6;
const RISE = 4;
const GRACE = 80;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
const horizontal = (side: WarmTooltipSide) => side === "top" || side === "bottom";

const anchorOf = (rect: DOMRect, side: WarmTooltipSide, gap: number): [number, number] => {
  if (side === "top") return [rect.left + rect.width / 2, rect.top - gap];
  if (side === "bottom") return [rect.left + rect.width / 2, rect.bottom + gap];
  if (side === "left") return [rect.left - gap, rect.top + rect.height / 2];
  return [rect.right + gap, rect.top + rect.height / 2];
};

const layoutOf = (x: number, y: number, width: number, height: number, side: WarmTooltipSide) => {
  if (horizontal(side)) {
    const X = clamp(x - width / 2, MARGIN, Math.max(MARGIN, window.innerWidth - MARGIN - width));
    return { X, Y: side === "top" ? y - height : y };
  }
  const Y = clamp(y - height / 2, MARGIN, Math.max(MARGIN, window.innerHeight - MARGIN - height));
  return { X: side === "left" ? x - width : x, Y };
};

const LAYER: Variants = {
  enter: ({ dir, across }: Swap) => ({
    opacity: dir === 0 ? 1 : 0,
    x: across ? 0 : SWAP_SHIFT * dir,
    y: across ? SWAP_SHIFT * dir : 0,
  }),
  show: { opacity: 1, x: 0, y: 0 },
  exit: ({ dir, across }: Swap) => ({
    opacity: 0,
    x: across ? 0 : -SWAP_SHIFT * dir,
    y: across ? -SWAP_SHIFT * dir : 0,
  }),
};

const GroupContext = createContext<GroupApi | null>(null);

/**
 * Adapted from React Bits WarmTooltip (MIT + Commons Clause v1.0), styled with Vaani hairlines & calm easing.
 */
export const WarmTooltipGroup = forwardRef<WarmTooltipGroupHandle, WarmTooltipGroupProps>(
  function WarmTooltipGroup(
    { delay = 320, warmWindow = 280, travel = 220, onWarmChange, children },
    ref
  ) {
    const reduce = useReducedMotion();
    const id = useId();
    const [current, setCurrent] = useState<Payload | null>(null);
    const [state, setState] = useState<Phase>("closed");
    const st = useRef<GroupState>({
      state: "closed",
      current: null,
      mode: "cold",
      instant: false,
      warmUntil: -Infinity,
      warm: false,
      swap: { dir: 0, across: false },
      closeTimer: undefined,
      leaveTimer: undefined,
      warmTimer: undefined,
    });
    const textRef = useRef<HTMLSpanElement | null>(null);
    const api = useRef<{
      show: (payload: Payload, mode: Mode) => void;
      hide: (tooltipId: string, instant?: boolean) => void;
    }>({
      show: () => {},
      hide: () => {},
    });

    const ax = useMotionValue(0);
    const ay = useMotionValue(0);
    const w = useMotionValue(0);
    const h = useMotionValue(0);
    const presence = useMotionValue(0);

    const place = useTransform(
      [ax, ay, w, h],
      ([x = 0, y = 0, width = 0, height = 0]: number[]) => {
        const side = st.current.current ? st.current.current.side : "top";
        const { X, Y } = layoutOf(x, y, width, height, side);
        return `translate(${X}px, ${Y}px)`;
      }
    );

    const arrowAt = useTransform(
      [ax, ay, w, h],
      ([x = 0, y = 0, width = 0, height = 0]: number[]) => {
        const side = st.current.current ? st.current.current.side : "top";
        const { X, Y } = layoutOf(x, y, width, height, side);
        return horizontal(side)
          ? clamp(x - X, 10, width - 10)
          : clamp(y - Y, 10, height - 10);
      }
    );

    const pop = useTransform(presence, (p) => {
      const c = st.current.current;
      const side = c ? c.side : "top";
      if (reduce || !c) return "none";
      const scale = c.popScale + (1 - c.popScale) * p;
      const rise = (1 - p) * RISE * SIGN[side] * (side === "left" ? -1 : 1);
      const tx = horizontal(side) ? 0 : rise;
      const ty = horizontal(side) ? rise : 0;
      return `translate(${tx}px, ${ty}px) scale(${scale})`;
    });

    const isWarm = () => st.current.state !== "closed" || now() < st.current.warmUntil;
    const notify = () => {
      const next = isWarm();
      if (next === st.current.warm) return;
      st.current.warm = next;
      onWarmChange?.(next);
    };

    const finishClose = () => {
      st.current.state = "closed";
      st.current.current = null;
      setState("closed");
      setCurrent(null);
      notify();
    };

    api.current.show = (payload: Payload, mode: Mode) => {
      clearTimeout(st.current.closeTimer);
      clearTimeout(st.current.leaveTimer);
      const prev = st.current.current;
      const fresh = st.current.state === "closed";
      if (prev && prev.id !== payload.id) {
        const [px, py] = anchorOf(prev.trigger.getBoundingClientRect(), prev.side, prev.gap);
        const [nx, ny] = anchorOf(payload.trigger.getBoundingClientRect(), payload.side, payload.gap);
        const across = !horizontal(payload.side);
        st.current.swap = { dir: Math.sign(across ? ny - py : nx - px) || 1, across };
      } else {
        st.current.swap = { dir: 0, across: !horizontal(payload.side) };
      }
      st.current.mode = fresh ? mode : mode === "instant" ? "instant" : "move";
      st.current.instant = mode === "instant";
      st.current.current = payload;
      st.current.state = "open";
      setCurrent(payload);
      setState("open");
      notify();
    };

    const beginClose = (instant: boolean) => {
      const c = st.current.current;
      if (!c || st.current.state !== "open") return;
      st.current.state = "closing";
      setState("closing");
      st.current.warmUntil = now() + c.warmWindow;
      clearTimeout(st.current.warmTimer);
      st.current.warmTimer = setTimeout(notify, c.warmWindow + 1);
      if (instant) {
        presence.jump(0);
        finishClose();
        return;
      }
      const closeMs = Math.round(c.popDuration * 0.8);
      animate(presence, 0, { duration: closeMs / 1000, ease: EASE_OUT });
      st.current.closeTimer = setTimeout(finishClose, closeMs);
    };

    api.current.hide = (tooltipId: string, instant?: boolean) => {
      const c = st.current.current;
      if (!c || c.id !== tooltipId || st.current.state !== "open") return;
      clearTimeout(st.current.leaveTimer);
      if (instant || st.current.instant) {
        beginClose(true);
        return;
      }
      st.current.leaveTimer = setTimeout(() => beginClose(false), GRACE);
    };

    const group = useMemo(
      () => ({
        id,
        delay,
        warmWindow,
        activeId: current ? current.id : null,
        isWarm,
        show: (payload: Payload, mode: Mode) => api.current.show(payload, mode),
        hide: (tooltipId: string, instant?: boolean) => api.current.hide(tooltipId, instant),
        reset: () => {
          if (st.current.current) api.current.hide(st.current.current.id, true);
          st.current.warmUntil = -Infinity;
          clearTimeout(st.current.warmTimer);
          notify();
        },
      }),
      [id, delay, warmWindow, current]
    );
    useImperativeHandle(ref, () => ({ reset: group.reset }), [group]);

    useLayoutEffect(() => {
      const c = st.current.current;
      const text = textRef.current;
      if (!c || !text || state !== "open") return;
      const [tx, ty] = anchorOf(c.trigger.getBoundingClientRect(), c.side, c.gap);
      const tw = text.offsetWidth + c.px * 2;
      const th = text.offsetHeight + c.py * 2;
      const mode = st.current.mode;
      if (mode === "move" && !reduce && travel > 0) {
        const tween = { duration: travel / 1000, ease: EASE_OUT };
        animate(ax, tx, tween);
        animate(ay, ty, tween);
        animate(w, tw, tween);
        animate(h, th, tween);
        animate(presence, 1, { duration: 0.12, ease: EASE_OUT });
        return;
      }
      ax.jump(tx);
      ay.jump(ty);
      w.jump(tw);
      h.jump(th);
      if (mode === "cold") {
        presence.jump(0);
        animate(presence, 1, { duration: c.popDuration / 1000, ease: EASE_OUT });
      } else {
        presence.jump(1);
      }
    }, [current, state, reduce, travel, ax, ay, w, h, presence]);

    useEffect(() => {
      if (state === "closed") return undefined;
      let raf = 0;
      const follow = () => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          const c = st.current.current;
          if (!c) return;
          const [tx, ty] = anchorOf(c.trigger.getBoundingClientRect(), c.side, c.gap);
          ax.jump(tx);
          ay.jump(ty);
        });
      };
      const onHidden = () => {
        if (document.visibilityState === "hidden" && st.current.current) {
          api.current.hide(st.current.current.id, true);
        }
      };
      window.addEventListener("scroll", follow, { capture: true, passive: true });
      window.addEventListener("resize", follow);
      document.addEventListener("visibilitychange", onHidden);
      return () => {
        cancelAnimationFrame(raf);
        window.removeEventListener("scroll", follow, { capture: true });
        window.removeEventListener("resize", follow);
        document.removeEventListener("visibilitychange", onHidden);
      };
    }, [state, ax, ay]);

    useEffect(
      () => () => {
        clearTimeout(st.current.closeTimer);
        clearTimeout(st.current.leaveTimer);
        clearTimeout(st.current.warmTimer);
      },
      []
    );

    const canPortal = typeof document !== "undefined";
    const side = current ? current.side : "top";
    const arrowStyle = horizontal(side) ? { left: arrowAt } : { top: arrowAt };

    return (
      <GroupContext.Provider value={group}>
        {children}
        {state !== "closed" && current && canPortal
          ? createPortal(
              <motion.span
                id={id}
                role="tooltip"
                className="pointer-events-none fixed top-0 left-0 z-[9999] block"
                data-side={side}
                style={
                  {
                    transform: place,
                    width: w,
                    height: h,
                    "--wt-surface": current.surfaceColor,
                    "--wt-ink": current.inkColor,
                    "--wt-radius": `${current.radius}px`,
                    "--wt-font": `${current.font}px`,
                    "--wt-origin": ORIGIN[side],
                  } as MotionStyle
                }
              >
                <motion.span
                  className="absolute inset-0 rounded-[var(--wt-radius)] [background:var(--wt-surface)] [color:var(--wt-ink)] border border-[var(--border-subtle)] [box-shadow:0_4px_16px_-4px_rgba(0,0,0,0.28)] [transform-origin:var(--wt-origin)]"
                  style={{ transform: pop, opacity: presence }}
                >
                  <AnimatePresence initial={false} custom={st.current.swap}>
                    <motion.span
                      key={current.id}
                      className="absolute inset-0 flex items-center justify-center"
                      custom={st.current.swap}
                      variants={LAYER}
                      initial="enter"
                      animate="show"
                      exit="exit"
                      transition={{ duration: reduce ? 0 : SWAP, ease: EASE_OUT }}
                    >
                      <span
                        ref={(el) => {
                          if (el) textRef.current = el;
                        }}
                        className="inline-flex items-center gap-2 whitespace-nowrap font-medium leading-tight [font-size:var(--wt-font)]"
                      >
                        {current.content}
                        {current.shortcut ? (
                          <kbd className="font-mono-key inline-flex h-4 items-center rounded px-1 text-[10px] font-medium tabular-nums [background:var(--surface)] [color:var(--muted)] border border-[var(--border-subtle)]">
                            {current.shortcut}
                          </kbd>
                        ) : null}
                      </span>
                    </motion.span>
                  </AnimatePresence>
                  {current.arrow ? (
                    <motion.span
                      className="absolute -m-1 h-2 w-2 rounded-[2px] [background:var(--wt-surface)] [transform:rotate(45deg)] data-[side=top]:bottom-[1px] data-[side=bottom]:top-[1px] data-[side=left]:right-[1px] data-[side=right]:left-[1px]"
                      data-side={side}
                      style={arrowStyle}
                      aria-hidden="true"
                    />
                  ) : null}
                </motion.span>
              </motion.span>,
              document.body
            )
          : null}
      </GroupContext.Provider>
    );
  }
);

function Trigger({
  content,
  shortcut,
  children,
  side = "right",
  delay,
  warmWindow,
  surfaceColor = "var(--surface-2)",
  inkColor = "var(--text)",
  size = "sm",
  radius = 8,
  gap = 8,
  arrow = true,
  popDuration = 140,
  popScale = 0.96,
  disabled = false,
  className = "",
}: WarmTooltipProps) {
  const group = useContext(GroupContext) as GroupApi;
  const id = useId();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const t = useRef<TriggerState>({ open: undefined });
  const preset = SIZES[size] || SIZES.sm;
  const coldDelay = delay ?? group.delay;
  const active = group.activeId === id;

  const payload = (): Payload => ({
    id,
    trigger: triggerRef.current as HTMLSpanElement,
    content,
    shortcut,
    side,
    gap,
    arrow,
    surfaceColor,
    inkColor,
    radius,
    font: preset.font,
    px: preset.px,
    py: preset.py,
    popDuration,
    popScale,
    warmWindow: warmWindow ?? group.warmWindow,
  });

  const hide = (instant?: boolean) => {
    clearTimeout(t.current.open);
    group.hide(id, instant);
  };

  const arm = () => {
    if (group.isWarm()) {
      group.show(payload(), "warm");
      return;
    }
    t.current.open = setTimeout(() => {
      group.show(payload(), "cold");
    }, coldDelay);
  };

  useEffect(() => {
    if (disabled) hide(true);
  }, [disabled]);

  useEffect(() => {
    if (!active) return undefined;
    const onOutside = (e: globalThis.PointerEvent) => {
      if (triggerRef.current && !triggerRef.current.contains(e.target as Node)) hide(false);
    };
    document.addEventListener("pointerdown", onOutside, true);
    return () => document.removeEventListener("pointerdown", onOutside, true);
  }, [active]);

  useEffect(
    () => () => {
      clearTimeout(t.current.open);
    },
    []
  );

  const handlers = disabled
    ? {}
    : {
        onPointerEnter: (e: ReactPointerEvent<HTMLSpanElement>) => {
          if (e.pointerType !== "touch" && e.buttons === 0) arm();
        },
        onPointerLeave: (e: ReactPointerEvent<HTMLSpanElement>) => {
          if (e.pointerType !== "touch") hide(false);
        },
        onPointerDown: () => hide(true),
        onFocus: (e: FocusEvent<HTMLSpanElement>) => {
          if ((e.target as HTMLElement).matches?.(":focus-visible")) {
            group.show(payload(), "instant");
          }
        },
        onBlur: () => hide(true),
        onKeyDown: (e: KeyboardEvent<HTMLSpanElement>) => {
          if (e.key === "Escape") hide(true);
        },
      };

  const described = children.props["aria-describedby"] as string | undefined;

  return (
    <span
      ref={triggerRef}
      className={`relative inline-flex align-middle${className ? ` ${className}` : ""}`}
      {...handlers}
    >
      {cloneElement(children, { "aria-describedby": active ? group.id : described })}
    </span>
  );
}

export function WarmTooltip(props: WarmTooltipProps) {
  const context = useContext(GroupContext);
  if (context) return <Trigger {...props} />;
  return (
    <WarmTooltipGroup delay={props.delay} warmWindow={props.warmWindow}>
      <Trigger {...props} />
    </WarmTooltipGroup>
  );
}
