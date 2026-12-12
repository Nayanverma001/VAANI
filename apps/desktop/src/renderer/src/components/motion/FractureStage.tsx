import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

interface FractureVeilProps {
  transitionKey: number;
  direction: number;
  resolvedTheme: "light" | "dark";
}

interface ShardSpec {
  dx: number;
  dy: number;
  rot: number;
  skewX: number;
  delay: number;
  accent: "crimson" | "ice";
  polygon: string;
}

const SHARDS: ShardSpec[] = [
  { dx: -72, dy: -52, rot: -12, skewX: -8, delay: 0.0, accent: "crimson", polygon: "polygon(0% 0%, 100% 4%, 92% 96%, 2% 100%)" },
  { dx: 26, dy: -68, rot: 9, skewX: 6, delay: 0.025, accent: "ice", polygon: "polygon(5% 0%, 98% 0%, 100% 93%, 0% 98%)" },
  { dx: -24, dy: -74, rot: -8, skewX: -5, delay: 0.04, accent: "crimson", polygon: "polygon(0% 5%, 100% 0%, 95% 100%, 4% 92%)" },
  { dx: 76, dy: -48, rot: 14, skewX: 8, delay: 0.015, accent: "crimson", polygon: "polygon(2% 0%, 100% 7%, 96% 100%, 0% 95%)" },

  { dx: -82, dy: 18, rot: 10, skewX: -6, delay: 0.03, accent: "ice", polygon: "polygon(0% 3%, 96% 0%, 100% 98%, 5% 93%)" },
  { dx: -36, dy: 38, rot: -14, skewX: 9, delay: 0.01, accent: "crimson", polygon: "polygon(4% 0%, 100% 5%, 94% 100%, 0% 96%)" },
  { dx: 42, dy: -34, rot: 13, skewX: -9, delay: 0.035, accent: "crimson", polygon: "polygon(0% 4%, 95% 0%, 100% 94%, 3% 100%)" },
  { dx: 80, dy: 26, rot: -11, skewX: 7, delay: 0.02, accent: "ice", polygon: "polygon(5% 0%, 100% 3%, 95% 100%, 0% 94%)" },

  { dx: -64, dy: 68, rot: -13, skewX: 7, delay: 0.02, accent: "crimson", polygon: "polygon(0% 0%, 98% 5%, 94% 100%, 3% 95%)" },
  { dx: -22, dy: 62, rot: 8, skewX: -5, delay: 0.045, accent: "ice", polygon: "polygon(4% 3%, 100% 0%, 96% 97%, 0% 100%)" },
  { dx: 30, dy: 72, rot: -9, skewX: 6, delay: 0.015, accent: "crimson", polygon: "polygon(0% 5%, 95% 0%, 100% 95%, 4% 100%)" },
  { dx: 70, dy: 56, rot: 12, skewX: -8, delay: 0.035, accent: "crimson", polygon: "polygon(3% 0%, 100% 6%, 93% 98%, 0% 95%)" },
];

/**
 * Synchronized architectural shard field that briefly breaks into geometric tiles and
 * locks back together across the viewport whenever switching Vaani tabs.
 */
export function FractureVeil({
  transitionKey,
  direction,
  resolvedTheme,
}: FractureVeilProps) {
  const reducedMotion = useReducedMotion();
  const [visibleKey, setVisibleKey] = useState<number | null>(null);

  useEffect(() => {
    if (transitionKey <= 0 || reducedMotion) return undefined;
    setVisibleKey(transitionKey);
    const timer = window.setTimeout(() => {
      setVisibleKey((current) => (current === transitionKey ? null : current));
    }, 720);
    return () => window.clearTimeout(timer);
  }, [transitionKey, reducedMotion]);

  const isDark = resolvedTheme === "dark";
  const shardBg = isDark ? "rgba(13, 13, 18, 0.80)" : "rgba(236, 238, 245, 0.82)";
  const crimsonEdge = isDark ? "rgba(244, 63, 94, 0.90)" : "rgba(225, 29, 72, 0.72)";
  const iceEdge = isDark ? "rgba(56, 189, 248, 0.75)" : "rgba(2, 132, 199, 0.62)";

  return (
    <AnimatePresence>
      {visibleKey !== null && (
        <motion.div
          key={visibleKey}
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, delay: 0.42, ease: "easeOut" }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 grid grid-cols-4 grid-rows-3 gap-1.5 overflow-hidden p-2"
          style={{ perspective: 1200 }}
        >
          {SHARDS.map((shard, index) => {
            const dir = direction >= 0 ? 1 : -1;
            const seam = shard.accent === "crimson" ? crimsonEdge : iceEdge;
            return (
              <motion.div
                key={index}
                initial={{
                  opacity: 0,
                  scale: 0.96,
                  x: 0,
                  y: 0,
                  rotateZ: 0,
                  rotateX: 0,
                  skewX: 0,
                }}
                animate={{
                  opacity: [0, 0.92, 0.78, 0],
                  scale: [0.98, 1.05, 0.99, 0.94],
                  x: [0, shard.dx * dir, shard.dx * dir * 0.25, 0],
                  y: [0, shard.dy * dir, shard.dy * dir * 0.2, 0],
                  rotateZ: [0, shard.rot * dir, shard.rot * dir * 0.2, 0],
                  rotateX: [0, dir * 10, dir * 2, 0],
                  skewX: [0, shard.skewX, 0, 0],
                }}
                transition={{
                  duration: 0.6,
                  delay: shard.delay,
                  times: [0, 0.34, 0.74, 1],
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="relative h-full w-full rounded-xl border"
                style={{
                  clipPath: shard.polygon,
                  backgroundColor: shardBg,
                  borderColor: seam,
                  boxShadow: `inset 0 1px 0 rgba(255,255,255,0.12), 0 0 22px -6px ${seam}`,
                  backdropFilter: "blur(8px)",
                }}
              />
            );
          })}

          {/* Reassembly laser seam sweep */}
          <motion.div
            initial={{ y: direction >= 0 ? "-15%" : "115%", opacity: 0.9 }}
            animate={{ y: direction >= 0 ? "115%" : "-15%", opacity: 0 }}
            transition={{ duration: 0.48, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-x-0 h-[2px]"
            style={{
              background:
                "linear-gradient(90deg, transparent 0%, #f43f5e 30%, #38bdf8 68%, transparent 100%)",
              boxShadow: "0 0 18px 2px rgba(244, 63, 94, 0.55)",
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
