import {
  TARGET_AUDIO_SAMPLE_RATE,
  encodeWavMono16Bit,
  selectNeutralSpeakerForSlot,
  type SessionVoiceProfile,
} from "@flow/core";

export interface VoiceQualityAssessment {
  ok: boolean;
  reason?: "too-short" | "too-quiet" | "clipped" | "noisy";
  rms: number;
  durationMs: number;
}

/**
 * Assesses whether an in-memory PCM slice contains clean enough single-speaker speech
 * to admit into a temporary 10-15 s session voice reference buffer.
 */
export function assessVoiceSampleQuality(
  pcm: Float32Array,
  sampleRate = TARGET_AUDIO_SAMPLE_RATE
): VoiceQualityAssessment {
  const durationMs = Math.round((pcm.length / sampleRate) * 1000);
  if (durationMs < 800 || pcm.length < Math.floor(sampleRate * 0.8)) {
    return { ok: false, reason: "too-short", rms: 0, durationMs };
  }

  let peak = 0;
  let sumSq = 0;
  for (let i = 0; i < pcm.length; i++) {
    const abs = Math.abs(pcm[i] ?? 0);
    if (abs > peak) peak = abs;
    sumSq += (pcm[i] ?? 0) * (pcm[i] ?? 0);
  }
  const rms = Math.sqrt(sumSq / pcm.length);

  if (peak >= 0.99) {
    return { ok: false, reason: "clipped", rms, durationMs };
  }
  if (rms < 0.02) {
    return { ok: false, reason: "too-quiet", rms, durationMs };
  }

  // Evaluate 30 ms frame energy & periodicity clarity to reject white-noise / background hum
  const frameLen = Math.floor(sampleRate * 0.03);
  let voicedFrames = 0;
  let quietFrames = 0;
  let voicedEnergy = 0;
  let quietEnergy = 0;
  let totalFrames = 0;
  let maxAutocorr = 0;

  for (let start = 0; start + frameLen <= pcm.length; start += frameLen) {
    totalFrames += 1;
    let fSq = 0;
    for (let i = 0; i < frameLen; i++) {
      const s = pcm[start + i] ?? 0;
      fSq += s * s;
    }
    const fRms = Math.sqrt(fSq / frameLen);
    if (fRms >= 0.022) {
      voicedFrames += 1;
      voicedEnergy += fRms;
      if (voicedFrames <= 8) {
        // Quick lag sweep for periodicity (human speech F0 vs flat broadband static)
        for (let lag = 48; lag <= 220; lag += 4) {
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
          const d = Math.sqrt(e0 * e1);
          if (d > 1e-6) {
            maxAutocorr = Math.max(maxAutocorr, num / d);
          }
        }
      }
    } else {
      quietFrames += 1;
      quietEnergy += fRms;
    }
  }

  if (totalFrames === 0 || voicedFrames / totalFrames < 0.35) {
    return { ok: false, reason: "too-quiet", rms, durationMs };
  }

  const meanVoiced = voicedEnergy / voicedFrames;
  if (quietFrames > 0) {
    const meanQuiet = quietEnergy / quietFrames;
    if (meanQuiet > 0.008 && meanVoiced / meanQuiet < 1.8) {
      return { ok: false, reason: "noisy", rms, durationMs };
    }
  } else if (maxAutocorr < 0.42) {
    return { ok: false, reason: "noisy", rms, durationMs };
  }

  return { ok: true, rms, durationMs };
}

interface SpeakerVoiceBuffer {
  chunks: Float32Array[];
  collectedSamples: number;
  refAudioWav?: Uint8Array;
  sampleDurationMs: number;
  lastActivityAtMs: number;
  qualityFailedCount: number;
}

export interface VoiceLifecycleOptions {
  sampleRate?: number;
  minSampleMs?: number;
  maxSampleMs?: number;
  idleTimeoutMs?: number;
  now?: () => number;
  onPurged?: (message: string) => void;
}

/**
 * Enforces strict per-session RAM-only voice reference management:
 * - Zero buffering unless consent is explicitly granted for this session.
 * - Accumulates only clean 10-15 s voiced audio per speaker.
 * - Auto-destroys buffers after 5 min of pause/speaker inactivity and immediately on end/quit.
 * - Uses stateless inline `ref_audio` (creates zero persistent remote voice IDs).
 */
export class SessionVoiceLifecycleManager {
  private consentAccepted = false;
  private everCollectedOrConsented = false;
  private readonly sampleRate: number;
  private readonly minSamples: number;
  private readonly maxSamples: number;
  private readonly idleTimeoutMs: number;
  private readonly now: () => number;
  private readonly onPurged?: (message: string) => void;

  private readonly speakers = new Map<string, SpeakerVoiceBuffer>();
  private pauseTimer: NodeJS.Timeout | null = null;
  private sweepTimer: NodeJS.Timeout | null = null;

  constructor(options?: VoiceLifecycleOptions) {
    this.sampleRate = options?.sampleRate ?? TARGET_AUDIO_SAMPLE_RATE;
    this.minSamples = Math.floor(
      ((options?.minSampleMs ?? 6_000) * this.sampleRate) / 1000
    );
    this.maxSamples = Math.floor(
      ((options?.maxSampleMs ?? 15_000) * this.sampleRate) / 1000
    );
    this.idleTimeoutMs = options?.idleTimeoutMs ?? 5 * 60 * 1000;
    this.now = options?.now ?? (() => Date.now());
    this.onPurged = options?.onPurged;
  }

  isConsentAccepted(): boolean {
    return this.consentAccepted;
  }

  setConsentAccepted(accepted: boolean): void {
    this.consentAccepted = accepted;
    if (accepted) {
      this.everCollectedOrConsented = true;
      this.ensureSweepTimer();
    } else {
      this.wipeSpeakerBuffers();
    }
  }

  private ensureSweepTimer(): void {
    if (this.sweepTimer) return;
    this.sweepTimer = setInterval(() => {
      const purged = this.purgeExpired();
      if (purged > 0) {
        this.onPurged?.("Expired temporary voice samples wiped cleanly after inactivity.");
      }
    }, 30_000);
    this.sweepTimer.unref?.();
  }

  ingestSample(
    speakerId: string,
    pcm: Float32Array
  ): { status: "skipped-no-consent" | "rejected-quality" | "collecting" | "ready"; progressPct: number } {
    if (!this.consentAccepted || speakerId === "me") {
      return { status: "skipped-no-consent", progressPct: 0 };
    }

    this.ensureSweepTimer();
    const t = this.now();
    let entry = this.speakers.get(speakerId);
    if (!entry) {
      entry = {
        chunks: [],
        collectedSamples: 0,
        sampleDurationMs: 0,
        lastActivityAtMs: t,
        qualityFailedCount: 0,
      };
      this.speakers.set(speakerId, entry);
    }
    entry.lastActivityAtMs = t;

    if (entry.refAudioWav) {
      return { status: "ready", progressPct: 100 };
    }

    const quality = assessVoiceSampleQuality(pcm, this.sampleRate);
    if (!quality.ok) {
      entry.qualityFailedCount += 1;
      return {
        status: "rejected-quality",
        progressPct: Math.min(99, Math.round((entry.collectedSamples / this.minSamples) * 100)),
      };
    }

    const remainingCapacity = Math.max(0, this.maxSamples - entry.collectedSamples);
    if (remainingCapacity > 0) {
      const slice = pcm.slice(0, Math.min(pcm.length, remainingCapacity));
      entry.chunks.push(slice);
      entry.collectedSamples += slice.length;
      this.everCollectedOrConsented = true;
    }

    if (entry.collectedSamples >= this.minSamples) {
      const merged = new Float32Array(entry.collectedSamples);
      let offset = 0;
      for (const c of entry.chunks) {
        merged.set(c, offset);
        offset += c.length;
        c.fill(0);
      }
      entry.chunks.length = 0;
      entry.refAudioWav = encodeWavMono16Bit(merged, this.sampleRate);
      merged.fill(0);
      entry.sampleDurationMs = Math.round((entry.collectedSamples / this.sampleRate) * 1000);
      return { status: "ready", progressPct: 100 };
    }

    return {
      status: "collecting",
      progressPct: Math.min(99, Math.round((entry.collectedSamples / this.minSamples) * 100)),
    };
  }

  getProfileForSpeaker(speakerId: string, slotIndex: number): SessionVoiceProfile {
    this.purgeExpired();

    const speaker = this.speakers.get(speakerId);
    const neutralFallback = selectNeutralSpeakerForSlot(slotIndex, "bulbul:v4-flash");
    const v3Fallback = selectNeutralSpeakerForSlot(slotIndex, "bulbul:v3");

    if (this.consentAccepted && speaker?.refAudioWav) {
      speaker.lastActivityAtMs = this.now();
      return {
        kind: "cloned",
        refAudioWav: speaker.refAudioWav,
        sampleDurationMs: speaker.sampleDurationMs,
        speakerNameFallback: neutralFallback,
        v3FallbackSpeaker: v3Fallback,
      };
    }

    return {
      kind: "neutral",
      speakerName: neutralFallback,
      v3FallbackSpeaker: v3Fallback,
      model: "bulbul:v4-flash",
    };
  }

  getActiveClonedSpeakerCount(): number {
    if (!this.consentAccepted) return 0;
    let count = 0;
    for (const s of this.speakers.values()) {
      if (s.refAudioWav) count += 1;
    }
    return count;
  }

  getMaxCollectionProgressPct(): number {
    if (!this.consentAccepted) return 0;
    let best = 0;
    for (const s of this.speakers.values()) {
      if (s.refAudioWav) return 100;
      const pct = Math.min(99, Math.round((s.collectedSamples / this.minSamples) * 100));
      if (pct > best) best = pct;
    }
    return best;
  }

  getBufferedSpeakerCount(): number {
    return this.speakers.size;
  }

  hasQualityWarning(speakerId: string): boolean {
    const s = this.speakers.get(speakerId);
    return Boolean(s && !s.refAudioWav && s.qualityFailedCount >= 2);
  }

  onPauseStarted(): void {
    this.clearPauseTimer();
    if (!this.consentAccepted && this.speakers.size === 0) return;
    this.pauseTimer = setTimeout(() => {
      this.destroyAll();
      this.onPurged?.("Temporary voice data wiped cleanly after 5 minutes paused.");
    }, this.idleTimeoutMs);
    this.pauseTimer.unref?.();
  }

  onResume(): void {
    this.clearPauseTimer();
    this.purgeExpired();
  }

  purgeExpired(currentNowMs = this.now()): number {
    let removed = 0;
    for (const [id, entry] of this.speakers.entries()) {
      if (currentNowMs - entry.lastActivityAtMs > this.idleTimeoutMs) {
        zeroSpeakerBuffer(entry);
        this.speakers.delete(id);
        removed += 1;
      }
    }
    return removed;
  }

  destroyAll(): { clearedCount: number; message?: string } {
    this.clearPauseTimer();
    if (this.sweepTimer) {
      clearInterval(this.sweepTimer);
      this.sweepTimer = null;
    }
    const hadAny = this.everCollectedOrConsented || this.speakers.size > 0;
    const count = this.wipeSpeakerBuffers();
    this.consentAccepted = false;
    this.everCollectedOrConsented = false;

    return {
      clearedCount: count,
      ...(hadAny
        ? {
            message:
              "Temporary voice samples wiped cleanly from memory. Zero audio or voice prints saved.",
          }
        : {}),
    };
  }

  private wipeSpeakerBuffers(): number {
    const count = this.speakers.size;
    for (const entry of this.speakers.values()) {
      zeroSpeakerBuffer(entry);
    }
    this.speakers.clear();
    return count;
  }

  private clearPauseTimer(): void {
    if (this.pauseTimer) {
      clearTimeout(this.pauseTimer);
      this.pauseTimer = null;
    }
  }
}

function zeroSpeakerBuffer(entry: SpeakerVoiceBuffer): void {
  for (const chunk of entry.chunks) {
    chunk.fill(0);
  }
  entry.chunks.length = 0;
  entry.collectedSamples = 0;
  if (entry.refAudioWav) {
    entry.refAudioWav.fill(0);
    entry.refAudioWav = undefined;
  }
}
