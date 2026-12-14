import { useEffect, useRef } from "react";
import type { OrbVisualState } from "../VoiceOrb3D.js";

interface WireframeBallOrbProps {
  size: number;
  accentColor: string;
  accent2: string;
  mutedColor: string;
  state: OrbVisualState;
  audioLevel: number;
  paused?: boolean;
  onActivate?: () => void;
}

type Vec3 = [number, number, number];
type Edge = [number, number];

function buildGeodesicSphere(): { vertices: Vec3[]; edges: Edge[] } {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw: Vec3[] = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ];

  const normalize = (v: Vec3): Vec3 => {
    const len = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / len, v[1] / len, v[2] / len];
  };

  const verts = raw.map(normalize);
  let faces: Array<[number, number, number]> = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];

  // Subdivide once into 42 vertices & 80 faces for an architectural geodesic orb
  const midpointCache = new Map<string, number>();
  const getMidpoint = (i1: number, i2: number): number => {
    const key = i1 < i2 ? `${i1}:${i2}` : `${i2}:${i1}`;
    const cached = midpointCache.get(key);
    if (cached !== undefined) return cached;
    const v1 = verts[i1]!;
    const v2 = verts[i2]!;
    const mid = normalize([(v1[0] + v2[0]) / 2, (v1[1] + v2[1]) / 2, (v1[2] + v2[2]) / 2]);
    const idx = verts.length;
    verts.push(mid);
    midpointCache.set(key, idx);
    return idx;
  };

  const nextFaces: Array<[number, number, number]> = [];
  for (const [a, b, c] of faces) {
    const ab = getMidpoint(a, b);
    const bc = getMidpoint(b, c);
    const ca = getMidpoint(c, a);
    nextFaces.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
  }
  faces = nextFaces;

  const edgeSet = new Set<string>();
  const edges: Edge[] = [];
  for (const [a, b, c] of faces) {
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, a],
    ] as const) {
      const k = p < q ? `${p}:${q}` : `${q}:${p}`;
      if (!edgeSet.has(k)) {
        edgeSet.add(k);
        edges.push([p, q]);
      }
    }
  }

  return { vertices: verts, edges };
}

const GEODESIC = buildGeodesicSphere();

/**
 * Interactive 3D wireframe geodesic ball: users can click to dictate or grab & drag to spin
 * with smooth rotational inertia, reacting cleanly to speech amplitude.
 */
export function WireframeBallOrb({
  size,
  accentColor,
  accent2,
  mutedColor,
  state,
  audioLevel,
  paused = false,
  onActivate,
}: WireframeBallOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    accentColor,
    accent2,
    mutedColor,
    state,
    audioLevel,
    paused,
  });
  stateRef.current = { accentColor, accent2, mutedColor, state, audioLevel, paused };

  const spinRef = useRef({
    rotX: 0.35,
    rotY: 0.4,
    vx: 0.14,
    vy: 0.42,
    dragging: false,
    moved: false,
    lastX: 0,
    lastY: 0,
    downX: 0,
    downY: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    let raf = 0;
    let last = performance.now();

    const draw = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;

      const s = stateRef.current;
      const spin = spinRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pixelSize = Math.round(size * dpr);
      if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
        canvas.width = pixelSize;
        canvas.height = pixelSize;
      }

      if (!spin.dragging && !s.paused) {
        const targetVy =
          s.state === "listening" ? 1.4 + s.audioLevel * 1.9 : s.state === "processing" ? 1.8 : 0.44;
        const targetVx = s.state === "listening" ? 0.32 : 0.14;
        spin.vx += (targetVx - spin.vx) * (1 - Math.exp(-dt * 3));
        spin.vy += (targetVy - spin.vy) * (1 - Math.exp(-dt * 3));
        spin.rotX += spin.vx * dt;
        spin.rotY += spin.vy * dt;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const boost = s.state === "listening" ? 1 + Math.min(1, s.audioLevel) * 0.14 : 1;
      const radius = size * 0.41 * boost;

      const cosX = Math.cos(spin.rotX);
      const sinX = Math.sin(spin.rotX);
      const cosY = Math.cos(spin.rotY);
      const sinY = Math.sin(spin.rotY);

      const projected: Vec3[] = GEODESIC.vertices.map(([vx, vy, vz]) => {
        // Rotate around Y then X
        const x1 = vx * cosY - vz * sinY;
        const z1 = vx * sinY + vz * cosY;
        const y2 = vy * cosX - z1 * sinX;
        const z2 = vy * sinX + z1 * cosX;
        const perspective = 2.6 / (2.6 - z2 * 0.65);
        return [cx + x1 * radius * perspective, cy + y2 * radius * perspective, z2];
      });

      const primaryStroke = s.state === "listening" ? s.accent2 : s.accentColor;

      // Sort back-to-front by midpoint depth for clean 3D depth perception
      const sortedEdges = GEODESIC.edges
        .map(([a, b]) => {
          const pa = projected[a]!;
          const pb = projected[b]!;
          return { a, b, depth: (pa[2] + pb[2]) * 0.5 };
        })
        .sort((e1, e2) => e1.depth - e2.depth);

      ctx.lineCap = "round";
      for (const edge of sortedEdges) {
        const pa = projected[edge.a]!;
        const pb = projected[edge.b]!;
        const frontness = Math.max(0.14, Math.min(1, (edge.depth + 1) * 0.5));
        ctx.beginPath();
        ctx.moveTo(pa[0], pa[1]);
        ctx.lineTo(pb[0], pb[1]);
        ctx.strokeStyle = frontness > 0.52 ? primaryStroke : s.mutedColor;
        ctx.globalAlpha = 0.18 + frontness * (s.state === "listening" ? 0.8 : 0.66);
        ctx.lineWidth = frontness > 0.65 ? 1.45 : 0.95;
        ctx.stroke();
      }

      // Draw crisp glowing vertices on the front hemisphere
      for (const p of projected) {
        if (p[2] < -0.1) continue;
        const alpha = 0.25 + ((p[2] + 0.1) / 1.1) * 0.7;
        ctx.beginPath();
        ctx.arc(p[0], p[1], p[2] > 0.45 ? 1.9 : 1.3, 0, Math.PI * 2);
        ctx.fillStyle = primaryStroke;
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (!s.paused) {
        raf = requestAnimationFrame(draw);
      }
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [size, paused, accentColor, accent2, mutedColor, state]);

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={(e) => {
        const spin = spinRef.current;
        spin.dragging = true;
        spin.moved = false;
        spin.lastX = e.clientX;
        spin.lastY = e.clientY;
        spin.downX = e.clientX;
        spin.downY = e.clientY;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const spin = spinRef.current;
        if (!spin.dragging) return;
        const dx = e.clientX - spin.lastX;
        const dy = e.clientY - spin.lastY;
        if (Math.hypot(e.clientX - spin.downX, e.clientY - spin.downY) > 5) {
          spin.moved = true;
        }
        spin.rotY += dx * 0.015;
        spin.rotX += dy * 0.015;
        spin.vy = dx * 0.35;
        spin.vx = dy * 0.35;
        spin.lastX = e.clientX;
        spin.lastY = e.clientY;
      }}
      onPointerUp={() => {
        const spin = spinRef.current;
        const wasDrag = spin.moved;
        spin.dragging = false;
        if (!wasDrag) onActivate?.();
      }}
      onPointerCancel={() => {
        spinRef.current.dragging = false;
      }}
      className="block h-full w-full cursor-grab active:cursor-grabbing"
    />
  );
}
