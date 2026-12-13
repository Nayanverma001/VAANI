import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

interface BlockRebuildVeilProps {
  transitionKey: number;
  direction: number;
  resolvedTheme: "light" | "dark";
}

interface VoxelSpec {
  id: number;
  row: number;
  col: number;
  startX: number;
  startY: number;
  startRotate: number;
  delay: number;
  isAccent: boolean;
}

const COLS = 8;
const ROWS = 5;

function buildVoxelGrid(): VoxelSpec[] {
  const specs: VoxelSpec[] = [];
  for (let row = 0; row < ROWS; row++) {
    // Bottom-to-top construction timing ("broken building reconstructs itself")
    const floorOrder = ROWS - 1 - row;
    for (let col = 0; col < COLS; col++) {
      const id = row * COLS + col;
      const seed = ((row * 31 + col * 17) % 11) - 5;
      const colBias = col - (COLS - 1) / 2;
      const startX = colBias * 18 + seed * 9;
      const startY = -58 - floorOrder * 18 - Math.abs(seed) * 10;
      const startRotate = ((id % 2 === 0 ? 1 : -1) * (8 + Math.abs(seed) * 2.2));
      const staggerAcross = Math.abs(colBias) * 0.01;
      const delay = floorOrder * 0.02 + staggerAcross;
      const isAccent = (row + col) % 5 === 0 || (row === 0 && col % 3 === 1);
      specs.push({
        id,
        row,
        col,
        startX,
        startY,
        startRotate,
        delay,
        isAccent,
      });
    }
  }
  return specs;
}

/**
 * High-framerate 60 FPS GPU-composited voxel masonry veil: broken architectural blocks
 * rain down and snap row-by-row from ground floor up, then cleanly clear on completion.
 * Uses only transform & opacity (no blur or clip-path repaints) for zero frame stutter.
 */
export function BlockRebuildVeil({
  transitionKey,
  direction,
  resolvedTheme,
}: BlockRebuildVeilProps) {
  const reducedMotion = useReducedMotion();
  const [activeKey, setActiveKey] = useState<number | null>(null);
  const blocks = useMemo(() => buildVoxelGrid(), []);

  useEffect(() => {
    if (transitionKey <= 0 || reducedMotion) return undefined;
    setActiveKey(transitionKey);
    const timer = window.setTimeout(() => {
      setActiveKey((cur) => (cur === transitionKey ? null : cur));
    }, 460);
    return () => window.clearTimeout(timer);
  }, [transitionKey, reducedMotion]);

  const isDark = resolvedTheme === "dark";

  return (
    <AnimatePresence>
      {activeKey !== null && (
        <motion.div
          key={activeKey}
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, delay: 0.27, ease: "easeOut" }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 grid grid-cols-8 grid-rows-5 gap-1 overflow-hidden p-1.5"
        >
          {blocks.map((block) => {
            const dirSign = direction >= 0 ? 1 : -1;
            return (
              <motion.div
                key={block.id}
                initial={{
                  opacity: 0.85,
                  x: block.startX * dirSign,
                  y: block.startY,
                  rotate: block.startRotate * dirSign,
                  scale: 0.42,
                }}
                animate={{
                  opacity: [0.95, 0.85, 0],
                  x: 0,
                  y: 0,
                  rotate: 0,
                  scale: [0.46, 1.02, 1],
                }}
                transition={{
                  duration: 0.3,
                  delay: block.delay,
                  times: [0, 0.65, 1],
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="relative h-full w-full rounded-[5px] border will-change-transform"
                style={{
                  backgroundColor: block.isAccent
                    ? "var(--accent-soft)"
                    : isDark
                      ? "rgba(255, 255, 255, 0.1)"
                      : "rgba(15, 23, 42, 0.08)",
                  borderColor: block.isAccent
                    ? "var(--accent)"
                    : isDark
                      ? "rgba(255, 255, 255, 0.18)"
                      : "rgba(15, 23, 42, 0.18)",
                  boxShadow: block.isAccent
                    ? "0 0 16px -3px var(--accent-glow)"
                    : undefined,
                }}
              />
            );
          })}

          {/* Construction ground-to-roof scanner beam */}
          <motion.div
            initial={{ y: "100%", opacity: 0.85 }}
            animate={{ y: "-10%", opacity: 0 }}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-x-0 h-[2px] will-change-transform"
            style={{
              background:
                "linear-gradient(90deg, transparent 5%, var(--accent) 40%, var(--accent-2) 65%, transparent 95%)",
              boxShadow: "0 0 16px 2px var(--accent-glow)",
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
