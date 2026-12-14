import { useEffect, useRef } from "react";
import type { OrbVisualState } from "../VoiceOrb3D.js";

interface FogSphereOrbProps {
  size: number;
  accentColor: string;
  accentLight: string;
  accent2: string;
  backgroundColor: string;
  state: OrbVisualState;
  audioLevel: number;
  paused?: boolean;
  onActivate?: () => void;
}

const VERTEX_SHADER = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
uniform float uTime;
uniform float uEnergy;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform vec3 uBg;
out vec4 fragColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.55;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    value += amp * noise(p);
    p = rot * p * 2.04;
    amp *= 0.5;
  }
  return value;
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) {
    fragColor = vec4(0.0);
    return;
  }

  float z = sqrt(max(0.0, 1.0 - r * r));
  vec3 normal = normalize(vec3(p, z));
  float fresnel = pow(1.0 - normal.z, 2.2);

  // Spherical curl-swirl fog texture
  vec2 swirl = vec2(
    p.x * cos(uTime * 0.35) - p.y * sin(uTime * 0.35),
    p.x * sin(uTime * 0.35) + p.y * cos(uTime * 0.35)
  );
  float n1 = fbm(swirl * 2.1 + vec2(uTime * 0.25, -uTime * 0.18));
  float n2 = fbm(swirl * 3.4 - vec2(uTime * 0.18, uTime * 0.28) + n1 * 1.4);
  float mist = smoothstep(0.18, 0.88, n1 * 0.55 + n2 * 0.65 + uEnergy * 0.18);

  vec3 fogCol = mix(uColor1, uColor2, smoothstep(0.25, 0.8, n2));
  fogCol = mix(fogCol, uColor3, fresnel * 0.72);
  fogCol = mix(uBg, fogCol, mist * (0.65 + 0.35 * fresnel));

  float sphereMask = smoothstep(1.0, 0.92, r);
  float rimGlow = fresnel * (0.65 + uEnergy * 0.55);
  vec3 outRgb = fogCol + fogCol * rimGlow * 0.4;
  float alpha = sphereMask * clamp(mist * 0.78 + fresnel * 0.92, 0.12, 0.98);
  fragColor = vec4(outRgb * alpha, alpha);
}`;

function parseHexToVec3(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").padEnd(6, "0");
  return [
    parseInt(clean.slice(0, 2), 16) / 255,
    parseInt(clean.slice(2, 4), 16) / 255,
    parseInt(clean.slice(4, 6), 16) / 255,
  ];
}

/**
 * Swirling volumetric fog sphere orb built with WebGL2 FBM shaders and crisp Fresnel glow.
 */
export function FogSphereOrb({
  size,
  accentColor,
  accentLight,
  accent2,
  backgroundColor,
  state,
  audioLevel,
  paused = false,
  onActivate,
}: FogSphereOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scheduleFrameRef = useRef<() => void>(() => {});
  const propsRef = useRef({
    accentColor,
    accentLight,
    accent2,
    backgroundColor,
    state,
    audioLevel,
    paused,
  });
  propsRef.current = {
    accentColor,
    accentLight,
    accent2,
    backgroundColor,
    state,
    audioLevel,
    paused,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true });
    if (!gl) return undefined;

    const compile = (type: number, source: string) => {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        gl.deleteShader(s);
        return null;
      }
      return s;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    const program = vs && fs ? gl.createProgram() : null;
    if (!vs || !fs || !program) return undefined;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return undefined;
    }

    const buf = gl.createBuffer();
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(program, "uTime");
    const uEnergy = gl.getUniformLocation(program, "uEnergy");
    const uColor1 = gl.getUniformLocation(program, "uColor1");
    const uColor2 = gl.getUniformLocation(program, "uColor2");
    const uColor3 = gl.getUniformLocation(program, "uColor3");
    const uBg = gl.getUniformLocation(program, "uBg");

    let simTime = 0;
    let last = performance.now();
    let raf = 0;

    const render = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const p = propsRef.current;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const px = Math.round(size * dpr);
      if (canvas.width !== px || canvas.height !== px) {
        canvas.width = px;
        canvas.height = px;
      }

      const speed = p.state === "listening" ? 2.1 + p.audioLevel * 2.2 : p.state === "processing" ? 2.4 : 0.7;
      if (!p.paused) simTime += dt * speed;

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.bindVertexArray(vao);

      const c1 = parseHexToVec3(p.state === "listening" ? p.accent2 : p.accentColor);
      const c2 = parseHexToVec3(p.accentLight);
      const c3 = parseHexToVec3(p.state === "listening" ? p.accentColor : p.accent2);
      const bg = parseHexToVec3(p.backgroundColor);

      gl.uniform1f(uTime, simTime);
      gl.uniform1f(uEnergy, p.state === "listening" ? 0.35 + Math.min(1, p.audioLevel) * 0.65 : 0.12);
      gl.uniform3f(uColor1, c1[0], c1[1], c1[2]);
      gl.uniform3f(uColor2, c2[0], c2[1], c2[2]);
      gl.uniform3f(uColor3, c3[0], c3[1], c3[2]);
      gl.uniform3f(uBg, bg[0], bg[1], bg[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (!p.paused) raf = requestAnimationFrame(render);
    };

    const scheduleFrame = () => {
      if (!raf) raf = requestAnimationFrame(render);
    };
    scheduleFrameRef.current = scheduleFrame;
    scheduleFrame();

    return () => {
      scheduleFrameRef.current = () => {};
      cancelAnimationFrame(raf);
      gl.deleteBuffer(buf);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    };
  }, [size]);

  useEffect(() => {
    scheduleFrameRef.current();
  }, [accentColor, accentLight, accent2, backgroundColor, state, audioLevel, paused]);

  return (
    <canvas
      ref={canvasRef}
      onClick={onActivate}
      className="block h-full w-full cursor-pointer"
    />
  );
}
