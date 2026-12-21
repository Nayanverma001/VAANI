import { TARGET_AUDIO_SAMPLE_RATE } from "../audio/wav.js";

export type VoiceGender = "male" | "female" | "unknown";

/**
 * Estimates fundamental pitch frequency (F0, in Hz) across voiced 30 ms frames
 * using normalized autocorrelation strictly in human speech bounds (80–310 Hz).
 * Runs 100% locally in < 1 ms with zero network calls.
 */
export function estimateVoicePitchHz(
  pcm: Float32Array,
  sampleRate = TARGET_AUDIO_SAMPLE_RATE
): number | undefined {
  const frameLen = Math.floor(sampleRate * 0.03);
  const minLag = Math.max(1, Math.floor(sampleRate / 310));
  const maxLag = Math.min(frameLen - 2, Math.floor(sampleRate / 80));
  if (pcm.length < frameLen || maxLag <= minLag) {
    return undefined;
  }

  const estimates: number[] = [];
  const step = Math.max(frameLen, Math.floor(pcm.length / 12));

  for (let start = 0; start + frameLen <= pcm.length && estimates.length < 10; start += step) {
    let energy = 0;
    for (let i = 0; i < frameLen; i++) {
      const s = pcm[start + i] ?? 0;
      energy += s * s;
    }
    const rms = Math.sqrt(energy / frameLen);
    if (rms < 0.025) continue; // Ignore silence / unvoiced consonants

    const corrs = new Float32Array(maxLag + 1);
    let globalMaxCorr = 0;

    for (let lag = minLag; lag <= maxLag; lag++) {
      let num = 0;
      let e0 = 0;
      let e1 = 0;
      for (let i = 0; i < frameLen - lag; i++) {
        const a = pcm[start + i] ?? 0;
        const b = pcm[start + i + lag] ?? 0;
        num += a * b;
        e0 += a * a;
        e1 += b * b;
      }
      const denom = Math.sqrt(e0 * e1);
      if (denom <= 1e-6) continue;
      const corr = num / denom;
      corrs[lag] = corr;
      if (corr > globalMaxCorr) {
        globalMaxCorr = corr;
      }
    }

    if (globalMaxCorr < 0.48) continue;

    // Pick the FIRST local peak >= 90% of globalMaxCorr (avoids octave/subharmonic errors at 2T/3T)
    const threshold = Math.max(0.48, globalMaxCorr * 0.9);
    let bestLag = -1;
    for (let lag = minLag + 1; lag < maxLag; lag++) {
      const c = corrs[lag] ?? 0;
      if (c >= threshold && c >= (corrs[lag - 1] ?? 0) && c >= (corrs[lag + 1] ?? 0)) {
        bestLag = lag;
        break;
      }
    }
    if (bestLag < 0) {
      // Fallback to global maximum if peak sits right on boundary
      let fallbackCorr = 0;
      for (let lag = minLag; lag <= maxLag; lag++) {
        if ((corrs[lag] ?? 0) > fallbackCorr) {
          fallbackCorr = corrs[lag] ?? 0;
          bestLag = lag;
        }
      }
    }

    if (bestLag > 0) {
      estimates.push(sampleRate / bestLag);
    }
  }

  if (estimates.length === 0) return undefined;
  estimates.sort((a, b) => a - b);
  return estimates[Math.floor(estimates.length / 2)];
}

/**
 * Classifies a speaker's pitch estimate into male/female/unknown using conservative human bounds.
 */
export function classifyGenderFromPitchHz(hz: number | undefined): VoiceGender {
  if (!hz || !Number.isFinite(hz)) return "unknown";
  if (hz >= 165) return "female";
  if (hz <= 152) return "male";
  return "unknown";
}

/**
 * Maintains a smoothed per-speaker running median F0 pitch so voice selection stays consistent
 * across turns instead of flipping between male and female on a single excited syllable.
 */
export class SpeakerGenderTracker {
  private readonly history = new Map<string, number[]>();

  observe(speakerId: string, pcm: Float32Array, sampleRate = TARGET_AUDIO_SAMPLE_RATE): VoiceGender {
    const hz = estimateVoicePitchHz(pcm, sampleRate);
    if (hz !== undefined) {
      let list = this.history.get(speakerId);
      if (!list) {
        list = [];
        this.history.set(speakerId, list);
      }
      list.push(hz);
      if (list.length > 9) {
        list.shift();
      }
    }
    return this.getGender(speakerId);
  }

  getGender(speakerId: string): VoiceGender {
    const list = this.history.get(speakerId);
    if (!list || list.length === 0) return "unknown";
    const sorted = [...list].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    return classifyGenderFromPitchHz(median);
  }

  reset(): void {
    this.history.clear();
  }
}
