import { TARGET_AUDIO_SAMPLE_RATE } from "../audio/wav.js";

export interface AcousticVector {
  pitchLogHz: number;
  brightnessRatio: number;
  lowBandRatio: number;
  zcr: number;
}

interface SpeakerCluster {
  speakerId: string;
  centroid: AcousticVector;
  sampleCount: number;
}

/**
 * Extracts a lightweight, volatile acoustic voice signature (pitch + spectral balance + ZCR)
 * from 16 kHz mono PCM for in-session "others" speaker clustering.
 * Returns null if the utterance lacks sufficient voiced frames (< ~0.75 s voiced audio).
 */
export function extractAcousticProfile(
  pcm: Float32Array,
  sampleRate = TARGET_AUDIO_SAMPLE_RATE
): AcousticVector | null {
  const frameLen = Math.floor(sampleRate * 0.03); // 30 ms
  const hopLen = Math.floor(sampleRate * 0.015); // 15 ms
  const minLag = Math.max(16, Math.floor(sampleRate / 340)); // ~340 Hz upper F0
  const maxLag = Math.min(frameLen - 4, Math.floor(sampleRate / 70)); // ~70 Hz lower F0

  if (pcm.length < frameLen * 4 || maxLag <= minLag) {
    return null;
  }

  let voicedFrames = 0;
  let sumPitchLog = 0;
  let sumBrightness = 0;
  let sumLowRatio = 0;
  let sumZcr = 0;

  for (let start = 0; start + frameLen <= pcm.length; start += hopLen) {
    let energy = 0;
    let zeroCrossings = 0;
    let highDiffEnergy = 0;
    let lowSmoothedEnergy = 0;

    let prev = pcm[start] ?? 0;
    let maPrev = prev;

    for (let i = 0; i < frameLen; i++) {
      const s = pcm[start + i] ?? 0;
      energy += s * s;
      if (i > 0) {
        if ((s >= 0 && prev < 0) || (s < 0 && prev >= 0)) {
          zeroCrossings += 1;
        }
        const diff = s - prev;
        highDiffEnergy += diff * diff;
        const smoothed = (s + prev + maPrev) / 3;
        lowSmoothedEnergy += smoothed * smoothed;
        maPrev = prev;
      }
      prev = s;
    }

    const rms = Math.sqrt(energy / frameLen);
    if (rms < 0.02) continue;

    // Normalized autocorrelation across [70 Hz, 340 Hz]
    const corrs = new Float32Array(maxLag + 1);
    let maxCorr = 0;
    for (let lag = minLag; lag <= maxLag; lag++) {
      let num = 0;
      let e0 = 0;
      let e1 = 0;
      const limit = frameLen - lag;
      for (let i = 0; i < limit; i++) {
        const a = pcm[start + i] ?? 0;
        const b = pcm[start + i + lag] ?? 0;
        num += a * b;
        e0 += a * a;
        e1 += b * b;
      }
      const denom = Math.sqrt(e0 * e1);
      if (denom > 1e-6) {
        const corr = num / denom;
        corrs[lag] = corr;
        if (corr > maxCorr) {
          maxCorr = corr;
        }
      }
    }

    if (maxCorr < 0.48) continue;

    // Prevent octave-halving errors: pick the shortest lag (highest F0) whose local peak
    // stays within 92% of the global maximum correlation.
    const acceptThreshold = Math.max(0.48, maxCorr * 0.92);
    let bestLag = 0;
    for (let lag = minLag + 1; lag < maxLag; lag++) {
      const c = corrs[lag] ?? 0;
      if (c >= acceptThreshold && c >= (corrs[lag - 1] ?? 0) && c >= (corrs[lag + 1] ?? 0)) {
        bestLag = lag;
        break;
      }
    }
    if (bestLag === 0) {
      for (let lag = minLag; lag <= maxLag; lag++) {
        if ((corrs[lag] ?? 0) === maxCorr) {
          bestLag = lag;
          break;
        }
      }
    }
    if (bestLag === 0) continue;

    const f0 = sampleRate / bestLag;
    voicedFrames += 1;
    sumPitchLog += Math.log2(f0 / 100);
    sumBrightness += Math.sqrt(highDiffEnergy / Math.max(energy, 1e-7));
    sumLowRatio += Math.sqrt(lowSmoothedEnergy / Math.max(energy, 1e-7));
    sumZcr += zeroCrossings / frameLen;
  }

  // Require at least ~0.45s of voiced periodic frames before clustering reliably
  if (voicedFrames < 28) {
    return null;
  }

  return {
    pitchLogHz: sumPitchLog / voicedFrames,
    brightnessRatio: sumBrightness / voicedFrames,
    lowBandRatio: sumLowRatio / voicedFrames,
    zcr: sumZcr / voicedFrames,
  };
}

function vectorDistance(a: AcousticVector, b: AcousticVector): number {
  const dp = (a.pitchLogHz - b.pitchLogHz) * 2.1;
  const db = (a.brightnessRatio - b.brightnessRatio) * 1.4;
  const dl = (a.lowBandRatio - b.lowBandRatio) * 1.1;
  const dz = (a.zcr - b.zcr) * 1.8;
  return Math.sqrt(dp * dp + db * db + dl * dl + dz * dz);
}

/**
 * Memory-only acoustic speaker clustering for the `"others"` audio track.
 * Assigns anonymous in-session IDs (`others-1`, `others-2`, ...) and never
 * stores voice prints to disk or identifies people across meetings.
 */
export class AcousticSpeakerDiarizer {
  private readonly clusters: SpeakerCluster[] = [];
  private readonly maxSpeakers: number;
  private readonly mergeThreshold: number;
  private lastSpeakerId = "others-1";

  constructor(options?: { maxSpeakers?: number; mergeThreshold?: number }) {
    this.maxSpeakers = options?.maxSpeakers ?? 5;
    this.mergeThreshold = options?.mergeThreshold ?? 0.65;
  }

  identifySpeaker(pcm: Float32Array, sampleRate = TARGET_AUDIO_SAMPLE_RATE): string {
    const vec = extractAcousticProfile(pcm, sampleRate);
    if (!vec) {
      return this.clusters.length > 0 ? this.lastSpeakerId : "others-1";
    }

    if (this.clusters.length === 0) {
      const id = "others-1";
      this.clusters.push({ speakerId: id, centroid: { ...vec }, sampleCount: 1 });
      this.lastSpeakerId = id;
      return id;
    }

    let closest = this.clusters[0]!;
    let closestDist = vectorDistance(vec, closest.centroid);
    for (let i = 1; i < this.clusters.length; i++) {
      const candidate = this.clusters[i]!;
      const dist = vectorDistance(vec, candidate.centroid);
      if (dist < closestDist) {
        closest = candidate;
        closestDist = dist;
      }
    }

    if (closestDist <= this.mergeThreshold || this.clusters.length >= this.maxSpeakers) {
      const alpha = 1 / Math.min(8, closest.sampleCount + 1);
      closest.centroid = {
        pitchLogHz: closest.centroid.pitchLogHz + (vec.pitchLogHz - closest.centroid.pitchLogHz) * alpha,
        brightnessRatio:
          closest.centroid.brightnessRatio +
          (vec.brightnessRatio - closest.centroid.brightnessRatio) * alpha,
        lowBandRatio:
          closest.centroid.lowBandRatio + (vec.lowBandRatio - closest.centroid.lowBandRatio) * alpha,
        zcr: closest.centroid.zcr + (vec.zcr - closest.centroid.zcr) * alpha,
      };
      closest.sampleCount += 1;
      this.lastSpeakerId = closest.speakerId;
      return closest.speakerId;
    }

    const nextId = `others-${this.clusters.length + 1}`;
    this.clusters.push({ speakerId: nextId, centroid: { ...vec }, sampleCount: 1 });
    this.lastSpeakerId = nextId;
    return nextId;
  }

  getSpeakerCount(): number {
    return this.clusters.length;
  }

  reset(): void {
    this.clusters.length = 0;
    this.lastSpeakerId = "others-1";
  }
}
