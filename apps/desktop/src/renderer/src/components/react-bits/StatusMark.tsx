import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { animate, useMotionValue, useReducedMotion } from "motion/react";

export type StatusMarkStatus = "pending" | "running" | "done" | "failed" | "cancelled";

export interface StatusMarkProps {
  status?: StatusMarkStatus;
  progress?: number;
  label?: ReactNode;
  color?: string;
  doneColor?: string;
  errorColor?: string;
  size?: number;
  strokeWidth?: number;
  dashes?: number;
  fontSize?: number;
  spinDuration?: number;
  arcLength?: number;
  drawDuration?: number;
  fillOpacity?: number;
  strike?: boolean;
  strikeDelay?: number;
  className?: string;
  style?: CSSProperties;
}

const UI = { type: "spring" as const, duration: 0.24, bounce: 0 };
const MORPH = {
  duration: 0.24,
  ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
};
const CHECK = "M7.5 12.25 10.5 15.25 16.75 8.75";
const CROSS = "M8.5 8.5 15.5 15.5M15.5 8.5 8.5 15.5";
const TEXT: Record<StatusMarkStatus, string> = {
  pending: "Pending",
  running: "In progress",
  done: "Completed",
  failed: "Failed",
  cancelled: "Cancelled",
};
const IDLE_DASH = 0.3;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Adapted from React Bits StatusMark (MIT + Commons Clause v1.0) using Vaani status tokens.
 */
export function StatusMark({
  status = "pending",
  progress,
  label,
  color = "var(--muted)",
  doneColor = "var(--accent-2)",
  errorColor = "var(--danger)",
  size = 18,
  strokeWidth = 1.75,
  dashes = 8,
  fontSize = 12,
  spinDuration = 1100,
  arcLength = 0.68,
  drawDuration = 220,
  fillOpacity = 0.08,
  strike = false,
  strikeDelay = 60,
  className = "",
  style,
}: StatusMarkProps) {
  const reduce = useReducedMotion();
  const r = 10 - strokeWidth / 2;
  const C = 2 * Math.PI * r;
  const P = C / Math.max(1, dashes);
  const determinate =
    status === "running" && typeof progress === "number" && Number.isFinite(progress);
  const indeterminate = status === "running" && !determinate;
  const solid = status === "running" || status === "done" || status === "failed";
  const targetArc = indeterminate
    ? arcLength
    : determinate
      ? clamp01(progress as number)
      : 1;

  const mode = useMotionValue(solid ? 1 : 0);
  const arc = useMotionValue(targetArc);
  const travel = useMotionValue(0);
  const ringRef = useRef<SVGCircleElement>(null);
  const geo = useRef({ C, P });
  geo.current = { C, P };
  const gen = useRef(0);

  const writeDash = () => {
    const g = geo.current;
    const m = mode.get();
    const a = arc.get();
    const dash = IDLE_DASH * g.P + (a * g.C - IDLE_DASH * g.P) * m;
    const gap = (1 - IDLE_DASH) * g.P + ((1 - a) * g.C - (1 - IDLE_DASH) * g.P) * m;
    ringRef.current?.setAttribute(
      "stroke-dasharray",
      `${Math.max(0, dash)} ${Math.max(0, gap)}`
    );
  };

  useLayoutEffect(() => {
    writeDash();
    ringRef.current?.setAttribute("stroke-dashoffset", String(travel.get()));
  }, [C, P]);

  useEffect(() => {
    const offs = [
      mode.on("change", writeDash),
      arc.on("change", writeDash),
      travel.on("change", (v: number) =>
        ringRef.current?.setAttribute("stroke-dashoffset", String(v))
      ),
    ];
    return () => {
      offs.forEach((off) => off());
      mode.stop();
      arc.stop();
      travel.stop();
    };
  }, [mode, arc, travel]);

  useEffect(() => {
    const g = ++gen.current;
    if (reduce) {
      mode.jump(solid ? 1 : 0);
      arc.jump(targetArc);
      travel.jump(0);
      return;
    }
    if (mode.get() === 0) arc.jump(targetArc);
    animate(mode, solid ? 1 : 0, MORPH);
    animate(arc, targetArc, UI);
    if (indeterminate) {
      const t0 = travel.get();
      animate(travel, [t0, t0 - C], {
        duration: spinDuration / 1000,
        ease: "linear",
        repeat: Infinity,
      });
      return;
    }
    const unit = determinate ? C : P;
    const to = Math.floor(travel.get() / unit) * unit;
    animate(travel, to, UI).then(() => {
      if (gen.current === g) travel.jump(0);
    });
  }, [status, determinate, indeterminate, solid, targetArc, reduce, C, P, spinDuration, mode, arc, travel]);

  const spoken =
    TEXT[status] + (determinate ? `, ${Math.round(clamp01(progress as number) * 100)}%` : "");
  const hasLabel = label !== undefined && label !== null;

  return (
    <span
      className={`group relative inline-flex items-center align-middle leading-none [gap:calc(var(--sm-size)*0.45)]${className ? ` ${className}` : ""}`}
      data-status={status}
      data-indeterminate={indeterminate ? "" : undefined}
      data-strike={strike ? "" : undefined}
      style={
        {
          "--sm-size": `${size}px`,
          "--sm-stroke": strokeWidth,
          "--sm-color": color,
          "--sm-done": doneColor,
          "--sm-error": errorColor,
          "--sm-fill": fillOpacity,
          "--sm-font": `${fontSize}px`,
          "--sm-draw": `${drawDuration}ms`,
          "--sm-strike-delay": `${120 + strikeDelay}ms`,
          "--sm-check-delay": "100ms",
          ...style,
        } as CSSProperties
      }
    >
      <svg
        className="shrink-0 overflow-visible [color:var(--sm-color)] [transition:color_180ms_cubic-bezier(0.22,1,0.36,1)] group-data-[status=done]:[color:var(--sm-done)] group-data-[status=failed]:[color:var(--sm-error)]"
        viewBox="0 0 24 24"
        width={size}
        height={size}
        role={hasLabel ? undefined : "img"}
        aria-label={hasLabel ? undefined : spoken}
        aria-hidden={hasLabel || undefined}
      >
        <circle
          className="[fill:currentColor] [stroke:currentColor] [stroke-width:var(--sm-stroke)] [fill-opacity:0] [stroke-opacity:0] [transition:fill-opacity_160ms_ease,stroke-opacity_180ms_ease] group-data-[status=running]:[stroke-opacity:0.2] group-data-[status=done]:[fill-opacity:var(--sm-fill)] group-data-[status=failed]:[fill-opacity:var(--sm-fill)]"
          cx="12"
          cy="12"
          r={r}
          transform="rotate(-90 12 12)"
        />
        <circle
          ref={ringRef}
          className="fill-none [stroke:currentColor] [stroke-width:var(--sm-stroke)] [stroke-linecap:round] opacity-60 [transition:opacity_180ms_ease] group-data-[status=running]:opacity-100 group-data-[status=done]:opacity-100 group-data-[status=failed]:opacity-100"
          cx="12"
          cy="12"
          r={r}
          transform="rotate(-90 12 12)"
        />
        <path
          className="fill-none [stroke:currentColor] [stroke-width:var(--sm-stroke)] [stroke-linecap:round] [stroke-linejoin:round] [stroke-dasharray:1_2] [stroke-dashoffset:1.05] opacity-0 [transition:stroke-dashoffset_150ms_cubic-bezier(0.22,1,0.36,1),opacity_0ms_linear_150ms] group-data-[status=done]:[stroke-dashoffset:0] group-data-[status=done]:opacity-100 group-data-[status=done]:[transition:stroke-dashoffset_var(--sm-draw)_cubic-bezier(0.22,1,0.36,1)_var(--sm-check-delay),opacity_0ms_linear_var(--sm-check-delay)]"
          d={CHECK}
          pathLength="1"
        />
        <path
          className="fill-none [stroke:currentColor] [stroke-width:var(--sm-stroke)] [stroke-linecap:round] [stroke-linejoin:round] [stroke-dasharray:1_2] [stroke-dashoffset:1.05] opacity-0 [transition:stroke-dashoffset_150ms_cubic-bezier(0.22,1,0.36,1),opacity_0ms_linear_150ms] group-data-[status=failed]:[stroke-dashoffset:0] group-data-[status=failed]:opacity-100 group-data-[status=failed]:[transition:stroke-dashoffset_var(--sm-draw)_cubic-bezier(0.22,1,0.36,1)_var(--sm-check-delay),opacity_0ms_linear_var(--sm-check-delay)] group-data-[status=cancelled]:[stroke-dashoffset:0] group-data-[status=cancelled]:opacity-100"
          d={CROSS}
          pathLength="1"
        />
      </svg>
      {hasLabel ? <span className="sr-only">{spoken}: </span> : null}
      {hasLabel ? (
        <span className="relative leading-tight [font-size:var(--sm-font)] font-medium">
          {label}
        </span>
      ) : null}
    </span>
  );
}
