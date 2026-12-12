import { useEffect, useRef, type ReactNode } from "react";

interface SmoothScrollAreaProps {
  resetKey: string;
  className?: string;
  children: ReactNode;
}

const DAMPING_RATE = 7.2;
const WHEEL_SCALE = 0.95;
const SETTLE_EPSILON = 0.35;

function normalizeWheelDelta(event: WheelEvent, clientHeight: number): number {
  if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) {
    return event.deltaY * 34;
  }
  if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
    return event.deltaY * Math.max(120, clientHeight * 0.85);
  }
  return event.deltaY;
}

function hasNativeNestedScroll(
  startTarget: EventTarget | null,
  root: HTMLElement,
  deltaY: number
): boolean {
  let node = startTarget instanceof HTMLElement ? startTarget : null;
  while (node && node !== root) {
    const tag = node.tagName;
    if (tag === "SELECT") return true;

    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    const isScrollable = overflowY === "auto" || overflowY === "scroll";
    if (isScrollable && node.scrollHeight > node.clientHeight + 1) {
      const canScrollDown = deltaY > 0 && node.scrollTop + node.clientHeight < node.scrollHeight - 1;
      const canScrollUp = deltaY < 0 && node.scrollTop > 1;
      if (canScrollDown || canScrollUp) {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * Calibrated momentum-damped scroll container replacing harsh stepped wheel jumps
 * with silky 60+ fps exponential easing while preserving native scrollbar & script scrolling.
 */
export function SmoothScrollArea({
  resetKey,
  className = "",
  children,
}: SmoothScrollAreaProps) {
  const ref = useRef<HTMLDivElement>(null);
  const currentY = useRef(0);
  const targetY = useRef(0);
  const rafId = useRef(0);
  const lastTime = useRef(0);
  const lastWriteAt = useRef(0);
  const lastWrittenTop = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (rafId.current) {
      cancelAnimationFrame(rafId.current);
      rafId.current = 0;
    }
    el.scrollTop = 0;
    currentY.current = 0;
    targetY.current = 0;
    lastWrittenTop.current = 0;
  }, [resetKey]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    const reducedMotionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");

    const stopLoop = () => {
      if (rafId.current) {
        cancelAnimationFrame(rafId.current);
        rafId.current = 0;
      }
      lastTime.current = 0;
    };

    const tick = (now: number) => {
      rafId.current = 0;
      const maxTop = Math.max(0, el.scrollHeight - el.clientHeight);
      targetY.current = Math.min(maxTop, Math.max(0, targetY.current));

      const dt = lastTime.current ? Math.min(0.05, (now - lastTime.current) / 1000) : 1 / 60;
      lastTime.current = now;

      const diff = targetY.current - currentY.current;
      if (Math.abs(diff) <= SETTLE_EPSILON) {
        currentY.current = targetY.current;
        lastWriteAt.current = performance.now();
        lastWrittenTop.current = currentY.current;
        el.scrollTop = currentY.current;
        lastTime.current = 0;
        return;
      }

      const blend = 1 - Math.exp(-dt * DAMPING_RATE);
      currentY.current += diff * blend;
      lastWriteAt.current = performance.now();
      lastWrittenTop.current = currentY.current;
      el.scrollTop = currentY.current;
      rafId.current = requestAnimationFrame(tick);
    };

    const onWheel = (event: WheelEvent) => {
      if (reducedMotionQuery?.matches) return;
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;

      const maxTop = Math.max(0, el.scrollHeight - el.clientHeight);
      if (maxTop <= 1) return;

      const pxDelta = normalizeWheelDelta(event, el.clientHeight);
      if (Math.abs(pxDelta) < 0.01) return;
      if (hasNativeNestedScroll(event.target, el, pxDelta)) return;

      event.preventDefault();

      if (!rafId.current) {
        currentY.current = el.scrollTop;
        targetY.current = el.scrollTop;
      }

      targetY.current = Math.min(maxTop, Math.max(0, targetY.current + pxDelta * WHEEL_SCALE));
      if (!rafId.current) {
        rafId.current = requestAnimationFrame(tick);
      }
    };

    const onScroll = () => {
      const now = performance.now();
      if (
        now - lastWriteAt.current < 48 &&
        Math.abs(el.scrollTop - lastWrittenTop.current) <= 2.5
      ) {
        return;
      }
      stopLoop();
      currentY.current = el.scrollTop;
      targetY.current = el.scrollTop;
      lastWrittenTop.current = el.scrollTop;
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      stopLoop();
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div ref={ref} data-vaani-scroll="true" className={className}>
      {children}
    </div>
  );
}
