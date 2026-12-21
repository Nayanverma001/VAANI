import fs from "node:fs";
import path from "node:path";

const SAMPLE_RATE = 48000;
const OUT_DIR = path.resolve(import.meta.dirname, "../public/audio");

fs.mkdirSync(OUT_DIR, { recursive: true });

function softClip(x) {
  return Math.tanh(x * 0.92);
}

function writeStereoWav(filePath, leftSamples, rightSamples) {
  const numFrames = leftSamples.length;
  const dataSize = numFrames * 4;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(2, 22); // Stereo
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 4, 28);
  buffer.writeUInt16LE(4, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, leftSamples[i]));
    const r = Math.max(-1, Math.min(1, rightSamples[i]));
    buffer.writeInt16LE(Math.round(l * 32767), 44 + i * 4);
    buffer.writeInt16LE(Math.round(r * 32767), 44 + i * 4 + 2);
  }

  fs.writeFileSync(filePath, buffer);
}

// Deterministic PRNG for clean repeatable breath/whoosh noise texture.
function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return (state / 0xffffffff) * 2 - 1;
  };
}

// 1. Warm Obsidian Ambient Bed (~29 seconds, calm harmonic progression + subtle pulse)
function generateAmbientBed() {
  const durationSec = 29;
  const totalSamples = SAMPLE_RATE * durationSec;
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  // Warm atmospheric chord progression in A minor / Fmaj7 / Dm9 / Em7
  const chords = [
    [110.0, 164.81, 220.0, 261.63, 329.63], // Am
    [87.31, 130.81, 174.61, 220.0, 329.63], // Fmaj7
    [73.42, 146.83, 220.0, 261.63, 329.63], // Dm9
    [82.41, 123.47, 164.81, 246.94, 293.66], // Em7
  ];

  const chordLen = durationSec / 4;
  let lpL = 0;
  let lpR = 0;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    const cPos = (t / chordLen) % chords.length;
    const cIdx = Math.floor(cPos);
    const cNext = (cIdx + 1) % chords.length;
    const frac = cPos - cIdx;
    const blend = frac > 0.85 ? (frac - 0.85) / 0.15 : 0;

    let sampleL = 0;
    let sampleR = 0;

    const current = chords[cIdx];
    const next = chords[cNext];

    for (let k = 0; k < current.length; k++) {
      const fA = current[k];
      const fB = next[k];
      const amp = 0.12 / (1 + k * 0.35);

      const detuneL = 1 - 0.0018 * (k + 1);
      const detuneR = 1 + 0.0018 * (k + 1);

      const toneL =
        (1 - blend) * Math.sin(2 * Math.PI * fA * detuneL * t + k * 0.7) +
        blend * Math.sin(2 * Math.PI * fB * detuneL * t + k * 0.7);
      const toneR =
        (1 - blend) * Math.sin(2 * Math.PI * fA * detuneR * t + k * 1.1) +
        blend * Math.sin(2 * Math.PI * fB * detuneR * t + k * 1.1);

      sampleL += toneL * amp;
      sampleR += toneR * amp;
    }

    // Subtle soft heartbeat pulse at ~1.67 Hz (100 BPM half-time feel) after 2.4s
    const pulseActive = t > 2.4 && t < 26.2 ? Math.min(1, (t - 2.4) * 0.8) : 0;
    const beatPhase = (t * 1.5) % 1;
    const subPulse = Math.exp(-beatPhase * 11) * Math.sin(2 * Math.PI * 55 * t) * 0.24 * pulseActive;

    // Gentle breathing low-pass filter keeping warmth intact
    const cutoff = 0.045 + 0.03 * Math.sin(t * 0.45);
    lpL += (sampleL + subPulse - lpL) * cutoff;
    lpR += (sampleR + subPulse - lpR) * cutoff;

    // Overall dynamic arc: calm intro fade -> build -> smooth outro decay, mastered near -14 dBFS RMS
    const intro = Math.min(1, t / 1.2);
    const outro = t > 25.4 ? Math.max(0, 1 - (t - 25.4) / 3.2) : 1;
    const gain = intro * outro * 2.15;

    left[i] = softClip(lpL * gain);
    right[i] = softClip(lpR * gain);
  }

  writeStereoWav(path.join(OUT_DIR, "ambient-bed.wav"), left, right);
}

// 2. Crisp mechanical keycap switch click
function generateKeyClick() {
  const n = Math.floor(SAMPLE_RATE * 0.16);
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const rng = createRng(42);
  let hp = 0;

  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const noise = rng();
    hp = noise * 0.65 - hp * 0.35;
    const click = hp * Math.exp(-t * 180) * 0.42;
    const thock = Math.sin(2 * Math.PI * (155 - t * 650) * t) * Math.exp(-t * 75) * 0.58;
    const s = (click + thock) * 0.85;
    left[i] = s;
    right[i] = s;
  }

  writeStereoWav(path.join(OUT_DIR, "sfx-keyclick.wav"), left, right);
}

// 3. Soft UI glass button tap
function generateTap() {
  const n = Math.floor(SAMPLE_RATE * 0.12);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const freq = 660 * Math.exp(-t * 28);
    const s = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 95) * 0.62;
    left[i] = s;
    right[i] = s;
  }

  writeStereoWav(path.join(OUT_DIR, "sfx-tap.wav"), left, right);
}

// 4. Silk soft breath whoosh for morphs & transitions
function generateWhoosh() {
  const duration = 0.42;
  const n = Math.floor(SAMPLE_RATE * duration);
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const rng = createRng(1337);
  let lpL = 0;
  let lpR = 0;

  for (let i = 0; i < n; i++) {
    const u = i / n;
    const env = Math.pow(Math.sin(Math.PI * u), 1.8);
    const alpha = 0.015 + 0.065 * env;
    lpL += (rng() - lpL) * alpha;
    lpR += (rng() - lpR) * alpha;
    left[i] = lpL * env * 0.68;
    right[i] = lpR * env * 0.68;
  }

  writeStereoWav(path.join(OUT_DIR, "sfx-whoosh.wav"), left, right);
}

// 5. Warm harmonic crystal chime on End Card
function generateChime() {
  const duration = 1.8;
  const n = Math.floor(SAMPLE_RATE * duration);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  const notes = [
    { freq: 440.0, delay: 0.0, pan: -0.25 },
    { freq: 659.25, delay: 0.045, pan: 0.2 },
    { freq: 987.77, delay: 0.09, pan: 0.0 },
  ];

  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    let sumL = 0;
    let sumR = 0;

    for (const note of notes) {
      const nt = t - note.delay;
      if (nt < 0) continue;
      const env = Math.min(1, nt / 0.008) * Math.exp(-nt * 2.6);
      const tone =
        (Math.sin(2 * Math.PI * note.freq * nt) * 0.78 +
          Math.sin(2 * Math.PI * note.freq * 2 * nt) * 0.18) *
        env *
        0.24;
      sumL += tone * (0.5 - note.pan * 0.35);
      sumR += tone * (0.5 + note.pan * 0.35);
    }

    left[i] = sumL;
    right[i] = sumR;
  }

  writeStereoWav(path.join(OUT_DIR, "sfx-chime.wav"), left, right);
}

generateAmbientBed();
generateKeyClick();
generateTap();
generateWhoosh();
generateChime();
console.log("Generated promo WAV audio files in", OUT_DIR);
