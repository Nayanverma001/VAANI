export const TARGET_AUDIO_SAMPLE_RATE = 16_000;
export const DEFAULT_STT_CHUNK_MS = 24_000;

export interface WavAudioChunk {
  wavBytes: Uint8Array;
  durationMs: number;
}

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
  const wav = createPcmWavHeader(dataByteLength, sampleRate, numChannels, bitsPerSample);
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const raw = samples[i] ?? 0;
    const clamped = Math.max(-1, Math.min(1, raw));
    const int16 = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
    view.setInt16(offset, int16, true);
    offset += 2;
  }

  return wav;
}

/**
 * Splits long PCM WAV recordings into chunks <= `maxChunkMs` (default 24s) so long uninterrupted
 * speeches never hit 30s single-request caps or timeouts. Picks the quietest frame near each
 * boundary so words are not cut cleanly mid-syllable.
 */
export function splitWavIntoChunks(
  wavBytes: Uint8Array,
  maxChunkMs = DEFAULT_STT_CHUNK_MS,
  fallbackDurationMs = 0
): WavAudioChunk[] {
  const header = inspectPcmWav(wavBytes);
  if (!header) {
    return [{ wavBytes, durationMs: fallbackDurationMs }];
  }

  const totalSamples = Math.floor(header.dataByteLength / header.blockAlign);
  const totalDurationMs = Math.round((totalSamples / header.sampleRate) * 1000);
  if (totalSamples === 0 || totalDurationMs <= maxChunkMs) {
    return [{ wavBytes, durationMs: totalDurationMs || fallbackDurationMs }];
  }

  const maxChunkSamples = Math.max(
    header.sampleRate,
    Math.floor((maxChunkMs / 1000) * header.sampleRate)
  );
  const minTailMergeMs = 1_500;
  const hardCeilingMs = Math.min(maxChunkMs + 4_000, 29_000);
  const windowSamples = Math.max(1, Math.floor(header.sampleRate * 0.1)); // 100ms pause scan step
  const pauseSearchSamples = Math.floor(header.sampleRate * 1.6);

  const chunks: WavAudioChunk[] = [];
  let cursor = 0;

  while (cursor < totalSamples) {
    const remainingSamples = totalSamples - cursor;
    const remainingMs = Math.round((remainingSamples / header.sampleRate) * 1000);

    let splitEnd = Math.min(totalSamples, cursor + maxChunkSamples);

    // If remaining audio barely exceeds maxChunkMs by <= 1.5s and stays under ceiling, keep intact
    if (remainingMs <= hardCeilingMs && remainingMs - maxChunkMs <= minTailMergeMs) {
      splitEnd = totalSamples;
    } else if (splitEnd < totalSamples) {
      const searchStart = Math.max(
        cursor + Math.floor(maxChunkSamples * 0.65),
        splitEnd - pauseSearchSamples
      );
      splitEnd = findQuietestSampleBoundary(
        wavBytes,
        header,
        searchStart,
        splitEnd,
        windowSamples
      );
    }

    const startByte = header.dataOffset + cursor * header.blockAlign;
    const sliceByteLength = (splitEnd - cursor) * header.blockAlign;
    const chunkWav = createPcmWavHeader(
      sliceByteLength,
      header.sampleRate,
      header.channels,
      header.bitsPerSample
    );
    chunkWav.set(wavBytes.subarray(startByte, startByte + sliceByteLength), 44);

    chunks.push({
      wavBytes: chunkWav,
      durationMs: Math.round(((splitEnd - cursor) / header.sampleRate) * 1000),
    });

    cursor = splitEnd;
  }

  return chunks;
}

interface PcmWavLayout {
  channels: number;
  sampleRate: number;
  bitsPerSample: number;
  blockAlign: number;
  dataOffset: number;
  dataByteLength: number;
}

function createPcmWavHeader(
  dataByteLength: number,
  sampleRate: number,
  channels: number,
  bitsPerSample: number
): Uint8Array {
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = channels * bytesPerSample;
  const wav = new Uint8Array(44 + dataByteLength);
  const view = new DataView(wav.buffer);

  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(view, 36, "data");
  view.setUint32(40, dataByteLength, true);
  return wav;
}

function inspectPcmWav(wavBytes: Uint8Array): PcmWavLayout | undefined {
  if (wavBytes.byteLength < 44) return undefined;
  const view = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);
  if (readAscii4(wavBytes, 0) !== "RIFF" || readAscii4(wavBytes, 8) !== "WAVE") {
    return undefined;
  }

  const audioFormat = view.getUint16(20, true);
  const channels = view.getUint16(22, true);
  const sampleRate = view.getUint32(24, true);
  const bitsPerSample = view.getUint16(34, true);
  const blockAlign = Math.max(1, view.getUint16(32, true));

  if (audioFormat !== 1 || channels < 1 || sampleRate <= 0 || bitsPerSample !== 16) {
    return undefined;
  }

  // Locate exact "data" subchunk cleanly
  let offset = 12;
  while (offset + 8 <= wavBytes.byteLength) {
    const id = readAscii4(wavBytes, offset);
    const size = view.getUint32(offset + 4, true);
    if (id === "data") {
      const dataOffset = offset + 8;
      const available = Math.max(0, wavBytes.byteLength - dataOffset);
      return {
        channels,
        sampleRate,
        bitsPerSample,
        blockAlign,
        dataOffset,
        dataByteLength: Math.min(size, available),
      };
    }
    offset += 8 + size + (size % 2);
  }

  return undefined;
}

function findQuietestSampleBoundary(
  wavBytes: Uint8Array,
  header: PcmWavLayout,
  startSample: number,
  endSample: number,
  windowSamples: number
): number {
  const view = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);
  let bestMid = endSample;
  let bestEnergy = Number.POSITIVE_INFINITY;

  for (let s = startSample; s + windowSamples <= endSample; s += windowSamples) {
    let sumSq = 0;
    for (let i = 0; i < windowSamples; i += 2) {
      const bytePos = header.dataOffset + (s + i) * header.blockAlign;
      if (bytePos + 2 > wavBytes.byteLength) break;
      const sample = view.getInt16(bytePos, true) / 32768;
      sumSq += sample * sample;
    }
    if (sumSq < bestEnergy) {
      bestEnergy = sumSq;
      bestMid = s + Math.floor(windowSamples / 2);
    }
  }

  return bestMid;
}

function readAscii4(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(
    bytes[offset] ?? 0,
    bytes[offset + 1] ?? 0,
    bytes[offset + 2] ?? 0,
    bytes[offset + 3] ?? 0
  );
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}
