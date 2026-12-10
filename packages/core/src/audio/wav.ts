export const TARGET_AUDIO_SAMPLE_RATE = 16_000;

export interface AudioLevels {
  /** Root-mean-square energy in range [0, 1]. */
  rms: number;
  /** Maximum absolute sample amplitude in range [0, 1]. */
  peak: number;
  /** Perceptually boosted loudness in range [0, 1] for smooth UI meters. */
  normalizedLevel: number;
}

export type AudioRejectionReason = "ok" | "too_short" | "silent";

export interface AudioEvaluation {
  accepted: boolean;
  reason: AudioRejectionReason;
  durationMs: number;
  rms: number;
  peak: number;
}

export interface AudioEvaluationOptions {
  minDurationMs?: number;
  minRms?: number;
  minPeak?: number;
}

/**
 * Measures RMS energy, peak amplitude, and a smoothed meter level (0..1) from PCM samples.
 */
export function calculateAudioLevels(samples: Float32Array): AudioLevels {
  if (samples.length === 0) {
    return { rms: 0, peak: 0, normalizedLevel: 0 };
  }

  let sumSquares = 0;
  let peak = 0;

  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i] ?? 0;
    const abs = Math.abs(sample);
    if (abs > peak) {
      peak = abs;
    }
    sumSquares += sample * sample;
  }

  const rms = Math.sqrt(sumSquares / samples.length);
  // Boost quiet speech cleanly while clamping to 1.0 for waveform bars
  const normalizedLevel = Math.min(1, Math.sqrt(rms) * 2.2);

  return { rms, peak, normalizedLevel };
}

/**
 * Checks whether a captured clip is long enough and contains real speech energy.
 * Short accidental taps (< 300ms) or pure silence are rejected cleanly.
 */
export function evaluateRecordedAudio(
  samples: Float32Array,
  sampleRate: number,
  options: AudioEvaluationOptions = {}
): AudioEvaluation {
  const minDurationMs = options.minDurationMs ?? 300;
  const minRms = options.minRms ?? 0.004;
  const minPeak = options.minPeak ?? 0.015;

  if (sampleRate <= 0 || samples.length === 0) {
    return {
      accepted: false,
      reason: "too_short",
      durationMs: 0,
      rms: 0,
      peak: 0,
    };
  }

  const durationMs = Math.round((samples.length / sampleRate) * 1000);
  const { rms, peak } = calculateAudioLevels(samples);

  if (durationMs < minDurationMs) {
    return {
      accepted: false,
      reason: "too_short",
      durationMs,
      rms,
      peak,
    };
  }

  if (rms < minRms && peak < minPeak) {
    return {
      accepted: false,
      reason: "silent",
      durationMs,
      rms,
      peak,
    };
  }

  return {
    accepted: true,
    reason: "ok",
    durationMs,
    rms,
    peak,
  };
}

/**
 * Resamples mono Float32 PCM audio down (or across) to a target sample rate (default 16 kHz)
 * using linear interpolation.
 */
export function downsampleFloat32(
  samples: Float32Array,
  inputSampleRate: number,
  targetSampleRate = TARGET_AUDIO_SAMPLE_RATE
): Float32Array {
  if (inputSampleRate <= 0 || targetSampleRate <= 0) {
    throw new Error("Sample rates must be positive numbers.");
  }

  if (samples.length === 0 || inputSampleRate === targetSampleRate) {
    return new Float32Array(samples);
  }

  const ratio = inputSampleRate / targetSampleRate;
  const outputLength = Math.max(1, Math.round(samples.length / ratio));
  const output = new Float32Array(outputLength);

  for (let i = 0; i < outputLength; i++) {
    const srcIndex = i * ratio;
    const lowIndex = Math.floor(srcIndex);
    const highIndex = Math.min(lowIndex + 1, samples.length - 1);
    const weight = srcIndex - lowIndex;
    const lowSample = samples[lowIndex] ?? 0;
    const highSample = samples[highIndex] ?? 0;
    output[i] = lowSample + (highSample - lowSample) * weight;
  }

  return output;
}

/**
 * Encodes mono Float32 PCM samples (-1..1) as a standard 16-bit PCM WAV file buffer.
 */
export function encodeWavMono16Bit(
  samples: Float32Array,
  sampleRate = TARGET_AUDIO_SAMPLE_RATE
): Uint8Array {
  const numChannels = 1;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const dataByteLength = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true); // PCM format chunk size
  view.setUint16(20, 1, true); // PCM audio format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(view, 36, "data");
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const raw = samples[i] ?? 0;
    const clamped = Math.max(-1, Math.min(1, raw));
    const int16 = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
    view.setInt16(offset, int16, true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}
