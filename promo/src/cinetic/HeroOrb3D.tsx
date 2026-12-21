import React, { useLayoutEffect, useRef } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type OrbMood = "pearl" | "sunset" | "meeting" | "indigo" | "climax";

const MOOD_PALETTES: Record<
  OrbMood,
  { c1: string; c2: string; c3: string; rim: string; ring: string; speed: number; wave: number }
> = {
  pearl: {
    c1: "#38bdf8",
    c2: "#a78bfa",
    c3: "#f9a8d4",
    rim: "#ffffff",
    ring: "#818cf8",
    speed: 1.0,
    wave: 0.075,
  },
  sunset: {
    c1: "#fb923c",
    c2: "#f43f5e",
    c3: "#60a5fa",
    rim: "#fef08a",
    ring: "#fbbf24",
    speed: 1.35,
    wave: 0.11,
  },
  meeting: {
    c1: "#22d3ee",
    c2: "#818cf8",
    c3: "#f472b6",
    rim: "#e0f2fe",
    ring: "#38bdf8",
    speed: 1.65,
    wave: 0.135,
  },
  indigo: {
    c1: "#818cf8",
    c2: "#c084fc",
    c3: "#38bdf8",
    rim: "#e9d5ff",
    ring: "#a78bfa",
    speed: 1.15,
    wave: 0.095,
  },
  climax: {
    c1: "#fbbf24",
    c2: "#f472b6",
    c3: "#38bdf8",
    rim: "#ffffff",
    ring: "#fde68a",
    speed: 1.45,
    wave: 0.125,
  },
};

const VERTEX_SHADER = `
uniform float uTime;
uniform float uWave;
varying vec3 vNormalW;
varying vec3 vWorldPos;
varying float vDisp;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

void main() {
  vec3 p = position;
  float n1 = noise(normalize(p) * 2.6 + vec3(uTime * 0.55, uTime * 0.32, -uTime * 0.4));
  float n2 = noise(normalize(p) * 5.2 - vec3(uTime * 0.7, -uTime * 0.45, uTime * 0.5));
  float disp = (n1 * 0.65 + n2 * 0.35 - 0.5) * uWave * 2.0;
  vec3 displaced = p + normal * disp;
  vDisp = disp;
  vec4 wp = modelMatrix * vec4(displaced, 1.0);
  vWorldPos = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FRAGMENT_SHADER = `
uniform float uTime;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform vec3 uRimColor;
varying vec3 vNormalW;
varying vec3 vWorldPos;
varying float vDisp;

void main() {
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float fresnel = pow(1.0 - max(0.0, dot(N, V)), 2.5);

  // Pearlescent internal iridescent flow bands
  float flow1 = 0.5 + 0.5 * sin(N.x * 3.8 + N.y * 2.6 + uTime * 1.1 + vDisp * 12.0);
  float flow2 = 0.5 + 0.5 * cos(N.z * 3.2 - N.x * 2.2 - uTime * 0.85);
  vec3 core = mix(uColor1, uColor2, flow1);
  core = mix(core, uColor3, flow2 * 0.75);

  // Crisp studio key + opposing soft bounce + iridescent specular hotspot
  vec3 L1 = normalize(vec3(-0.65, 0.85, 0.75));
  vec3 H1 = normalize(L1 + V);
  float diff = max(0.0, dot(N, L1)) * 0.34 + 0.68;
  float spec1 = pow(max(0.0, dot(N, H1)), 42.0);

  vec3 L2 = normalize(vec3(0.8, -0.5, 0.4));
  vec3 H2 = normalize(L2 + V);
  float spec2 = pow(max(0.0, dot(N, H2)), 22.0) * 0.55;

  // White luminous core pearl lift
  vec3 col = core * diff;
  col = mix(col, vec3(1.0), fresnel * 0.38);
  col += uRimColor * fresnel * 0.9;
  col += vec3(1.0, 0.98, 0.96) * (spec1 * 1.1 + spec2 * 0.4);
  col += core * (vDisp * 2.2);

  gl_FragColor = vec4(col, 0.98);
}
`;

interface OrbWorld {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  orbMat: THREE.ShaderMaterial;
  orbMesh: THREE.Mesh;
  ringA: THREE.Mesh;
  ringB: THREE.Mesh;
  ringAMat: THREE.MeshPhysicalMaterial;
  ringBMat: THREE.MeshPhysicalMaterial;
  particles: THREE.Points;
  particleMat: THREE.PointsMaterial;
}

// Single shared WebGLRenderer across ALL Remotion frames & compositions (cinetic GLView pattern)
let sharedRenderer: THREE.WebGLRenderer | null = null;
let sharedWorld: OrbWorld | null = null;

function getSharedOrbEngine(): { renderer: THREE.WebGLRenderer; world: OrbWorld } {
  if (!sharedRenderer) {
    sharedRenderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: "low-power",
    });
    sharedRenderer.setClearColor(0x000000, 0);
    sharedRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    sharedRenderer.toneMappingExposure = 1.16;
    sharedRenderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  if (!sharedWorld) {
    const scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(sharedRenderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 1.1;
    pm.dispose();

    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(-4, 5, 5);
    scene.add(key);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.3);
    rimLight.position.set(4, -3, 3);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0, 6.85);

    const orbMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uWave: { value: 0.09 },
        uColor1: { value: new THREE.Color("#38bdf8") },
        uColor2: { value: new THREE.Color("#a78bfa") },
        uColor3: { value: new THREE.Color("#fb7185") },
        uRimColor: { value: new THREE.Color("#ffffff") },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
    });

    const orbMesh = new THREE.Mesh(new THREE.SphereGeometry(1.12, 72, 72), orbMat);
    scene.add(orbMesh);

    const ringAMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#a5b4fc"),
      metalness: 0.72,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.9,
    });
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.44, 0.026, 24, 128), ringAMat);
    ringA.rotation.set(1.18, 0.25, 0);
    scene.add(ringA);

    const ringBMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#fde68a"),
      metalness: 0.85,
      roughness: 0.12,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.78,
    });
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.66, 0.015, 18, 128), ringBMat);
    ringB.rotation.set(0.62, -0.58, 0.4);
    scene.add(ringB);

    // Deterministic seeded 3D particle halo (no Math.random!)
    const count = 180;
    const positions = new Float32Array(count * 3);
    let seed = 4219;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };
    for (let i = 0; i < count; i++) {
      const r = 1.55 + rand() * 0.42;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: new THREE.Color("#ffffff"),
      size: 0.042,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particles = new THREE.Points(pGeo, particleMat);
    scene.add(particles);

    sharedWorld = {
      scene,
      camera,
      orbMat,
      orbMesh,
      ringA,
      ringB,
      ringAMat,
      ringBMat,
      particles,
      particleMat,
    };
  }

  return { renderer: sharedRenderer, world: sharedWorld };
}

export interface HeroOrb3DProps {
  size: number;
  mood: OrbMood;
  energy?: number;
  spinOffset?: number;
  style?: React.CSSProperties;
}

/**
 * True Three.js WebGL GLSL iridescent 3D orb + metallic clearcoat orbital rings + 3D starlight halo.
 * Deterministic frame-by-frame seek using one shared renderer (`GLView` pattern from `Leonxlnx/cinetic`).
 */
export const HeroOrb3D: React.FC<HeroOrb3DProps> = ({
  size,
  mood,
  energy = 1,
  spinOffset = 0,
  style,
}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const pal = MOOD_PALETTES[mood];

  useLayoutEffect(() => {
    const c = ref.current;
    if (!c) return;
    const { renderer, world } = getSharedOrbEngine();
    const px = Math.max(64, Math.round(size * 1.25));
    if (c.width !== px) c.width = px;
    if (c.height !== px) c.height = px;
    renderer.setSize(px, px, false);

    world.orbMat.uniforms.uTime.value = t * pal.speed + spinOffset;
    world.orbMat.uniforms.uWave.value = pal.wave * energy;
    world.orbMat.uniforms.uColor1.value.set(pal.c1);
    world.orbMat.uniforms.uColor2.value.set(pal.c2);
    world.orbMat.uniforms.uColor3.value.set(pal.c3);
    world.orbMat.uniforms.uRimColor.value.set(pal.rim);

    world.orbMesh.rotation.y = t * 0.45 + spinOffset;
    world.orbMesh.rotation.x = Math.sin(t * 0.5) * 0.25;
    const beatS = 1 + Math.sin(t * 4.0) * 0.03 * energy;
    world.orbMesh.scale.setScalar(beatS);

    world.ringAMat.color.set(pal.ring);
    world.ringA.rotation.set(1.18 + Math.sin(t * 0.6) * 0.16, t * 0.72 + spinOffset, 0.2);
    world.ringB.rotation.set(0.55 - t * 0.45, -t * 0.54 + spinOffset, 0.42);

    world.particles.rotation.y = t * 0.22 + spinOffset * 0.4;
    world.particles.rotation.x = Math.sin(t * 0.28) * 0.18;
    world.particleMat.color.set(pal.rim);

    world.camera.position.set(Math.sin(t * 0.45) * 0.26, Math.cos(t * 0.35) * 0.18, 6.85);
    world.camera.lookAt(0, 0, 0);

    renderer.render(world.scene, world.camera);
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, px, px);
    ctx.drawImage(renderer.domElement, 0, 0, px, px);
  }, [frame, t, size, pal, energy, spinOffset]);

  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        ...style,
      }}
    >
      {/* Ambient volumetric bloom behind the 3D sphere */}
      <div
        style={{
          position: "absolute",
          inset: "-20%",
          borderRadius: "9999px",
          background: `radial-gradient(circle, ${pal.c1}55 0%, ${pal.c2}33 42%, transparent 72%)`,
          filter: "blur(38px)",
          pointerEvents: "none",
        }}
      />
      <canvas
        ref={ref}
        style={{
          width: size,
          height: size,
          display: "block",
          position: "relative",
          zIndex: 1,
        }}
      />
    </div>
  );
};
