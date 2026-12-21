import fs from "node:fs";
import path from "node:path";

const SAMPLE_RATE = 48000;
const OUT_DIR = path.resolve(import.meta.dirname, "../public/audio/launch");
fs.mkdirSync(OUT_DIR, { recursive: true });

// Read VO manifest if present so the music bed matches exact launch video duration + 2s tail
const MANIFEST_PATH = path.resolve(import.meta.dirname, "../src/launch/vo-manifest.json");
let durationSec = 58;
if (fs.existsSync(MANIFEST_PATH)) {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  durationSec = Math.ceil((manifest.totalSeconds ?? 55) + 1.5);
}

function softClip(x) {
  return Math.tanh(x * 0.9);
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
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(2, 22);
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

/**
 * Generates an upbeat, warm modern SaaS pre-launch soundtrack (112 BPM):
 * silky Rhodes-style chords (Fmaj7 -> G6 -> Em7 -> Am9), subtle soft pluck arpeggio,
 * gentle warm sub-kick pulse, and smooth intro/outro fade so the female voiceover cuts through cleanly.
 */
function generateLaunchBed() {
  const totalSamples = SAMPLE_RATE * durationSec;
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  const bpm = 112;
  const beatSec = 60 / bpm;
  const barSec = beatSec * 4;

  // Uplifting warm tech-launch progression: Fmaj7 | G6 | Em7 | Am9
  const chords = [
    { pad: [174.61, 220.0, 261.63, 329.63], arp: [349.23, 440.0, 523.25, 659.25], bass: 87.31 },
    { pad: [196.0, 246.94, 293.66, 329.63], arp: [392.0, 493.88, 587.33, 659.25], bass: 98.0 },
    { pad: [164.81, 196.0, 246.94, 293.66], arp: [329.63, 392.0, 493.88, 587.33], bass: 82.41 },
    { pad: [110.0, 164.81, 196.0, 246.94, 261.63], arp: [329.63, 392.0, 493.88, 523.25], bass: 110.0 },
  ];

  let lpL = 0;
  let lpR = 0;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    const barPos = t / barSec;
    const barIdx = Math.floor(barPos) % chords.length;
    const barFrac = barPos - Math.floor(barPos);
    const chord = chords[barIdx];
    const nextChord = chords[(barIdx + 1) % chords.length];
    const blend = barFrac > 0.9 ? (barFrac - 0.9) / 0.1 : 0;

    // 1. Silky warm Rhodes pad
    let padL = 0;
    let padR = 0;
    for (let k = 0; k < Math.min(chord.pad.length, nextChord.pad.length); k++) {
      const f = chord.pad[k] * (1 - blend) + nextChord.pad[k] * blend;
      const amp = 0.055 / (1 + k * 0.25);
      padL += Math.sin(2 * Math.PI * f * 0.9985 * t + k * 0.5) * amp;
      padR += Math.sin(2 * Math.PI * f * 1.0015 * t + k * 1.1) * amp;
    }

    // 2. Soft airy eighth-note glassy pluck arpeggio (gentle stereo ping-pong)
    const energy = t < 3 ? t / 3 : t > durationSec - 5 ? Math.max(0, (durationSec - t) / 5) : 1;
    const arpActive = t > 2.2 && t < durationSec - 3.2 ? Math.min(1, (t - 2.2) / 1.5) : 0;
    const stepDur = beatSec / 2;
    const stepIdx = Math.floor(t / stepDur);
    const stepTime = t - stepIdx * stepDur;
    const arpNote = chord.arp[stepIdx % chord.arp.length];
    const arpEnv = Math.exp(-stepTime * 9.5) * (0.6 + 0.4 * Math.sin(stepIdx * 0.9));
    const arpTone =
      (Math.sin(2 * Math.PI * arpNote * t) * 0.72 +
        Math.sin(2 * Math.PI * arpNote * 2 * t) * 0.18) *
      arpEnv *
      0.036 *
      arpActive;
    const pan = stepIdx % 2 === 0 ? 0.35 : 0.65;
    const arpL = arpTone * (1 - pan) * 1.4;
    const arpR = arpTone * pan * 1.4;

    // 3. Soft warm pulsing sub-kick on quarter notes
    const kickActive = t > 4.0 && t < durationSec - 4.2 ? Math.min(1, (t - 4.0) / 1.5) : 0;
    const beatTime = t % beatSec;
    const kickFreq = 52 + 65 * Math.exp(-beatTime * 22);
    const kick = Math.sin(2 * Math.PI * kickFreq * beatTime) * Math.exp(-beatTime * 8.5) * 0.18 * kickActive;

    // 4. Warm bass floor
    const bassFreq = chord.bass * (1 - blend) + nextChord.bass * blend;
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * 0.08 * energy;

    // Gentle low-pass smoothing so voiceover owns 1.5-5 kHz presence cleanly
    const rawL = padL + arpL + kick + bass;
    const rawR = padR + arpR + kick + bass;
    const alpha = 0.085 + 0.045 * Math.sin(t * 0.35);
    lpL += (rawL - lpL) * alpha;
    lpR += (rawR - lpR) * alpha;

    const fadeIn = Math.min(1, t / 0.8);
    const fadeOut = t > durationSec - 2.6 ? Math.max(0, (durationSec - t) / 2.6) : 1;
    const master = fadeIn * fadeOut * 1.15;

    left[i] = softClip(lpL * master);
    right[i] = softClip(lpR * master);
  }

  const outPath = path.join(OUT_DIR, "launch-bed.wav");
  writeStereoWav(outPath, left, right);
  console.log(`Generated ${outPath} (${durationSec}s)`);
}

generateLaunchBed();
