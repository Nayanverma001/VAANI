import type { OutputScript } from "../types/dictation.js";

export const MALE_FLASH_SPEAKERS: readonly string[] = [
  "shubh_enhi_ads",
] as const;

export const FEMALE_FLASH_SPEAKERS: readonly string[] = [
  "simran_en_customer",
  "kavya_hi_conversational",
] as const;

export const MALE_V3_SPEAKERS: readonly string[] = [
  "shubh",
  "rohan",
  "aditya",
] as const;

export const FEMALE_V3_SPEAKERS: readonly string[] = [
  "priya",
  "kavya",
] as const;

export const NEUTRAL_FLASH_SPEAKERS: readonly string[] = [
  "shubh_enhi_ads",
  "simran_en_customer",
  "kavya_hi_conversational",
] as const;

export const NEUTRAL_V3_SPEAKERS: readonly string[] = [
  "shubh",
  "priya",
  "rohan",
  "kavya",
  "aditya",
] as const;

/**
 * Selects a distinct neutral Sarvam voice persona consistently per remote speaker slot.
 */
export function selectNeutralSpeakerForSlot(
  slotIndex: number,
  model: "bulbul:v4-flash" | "bulbul:v3" = "bulbul:v4-flash"
): string {
  const safeIndex = Math.max(0, Math.floor(slotIndex));
  const list = model === "bulbul:v3" ? NEUTRAL_V3_SPEAKERS : NEUTRAL_FLASH_SPEAKERS;
  return list[safeIndex % list.length]!;
}

/**
 * Picks a gender-matched Sarvam Bulbul voice persona so female speakers sound female
 * and male speakers sound male.
 */
export function selectSpeakerByGender(
  gender: "male" | "female" | "unknown",
  slotIndex: number,
  model: "bulbul:v4-flash" | "bulbul:v3" = "bulbul:v4-flash"
): string {
  const safeIndex = Math.max(0, Math.floor(slotIndex));
  if (gender === "female") {
    const list = model === "bulbul:v3" ? FEMALE_V3_SPEAKERS : FEMALE_FLASH_SPEAKERS;
    return list[safeIndex % list.length]!;
  }
  if (gender === "male") {
    const list = model === "bulbul:v3" ? MALE_V3_SPEAKERS : MALE_FLASH_SPEAKERS;
    return list[safeIndex % list.length]!;
  }
  return selectNeutralSpeakerForSlot(safeIndex, model);
}

export type SessionVoiceProfile =
  | {
      kind: "neutral";
      speakerName: string;
      v3FallbackSpeaker?: string;
      model?: "bulbul:v4-flash" | "bulbul:v3";
    }
  | {
      kind: "cloned";
      refAudioWav: Uint8Array;
      sampleDurationMs: number;
      speakerNameFallback: string;
      v3FallbackSpeaker?: string;
    };

export interface TtsSynthesizeRequest {
  text: string;
  targetLanguage: string;
  outputScript?: OutputScript;
  voiceProfile: SessionVoiceProfile;
  pace?: number;
  timeoutMs?: number;
}

export interface TtsSynthesizeResult {
  audioBytes: Uint8Array;
  mimeType: string;
  latencyMs: number;
  usedClonedVoice: boolean;
  providerId: string;
  model: string;
  fallbackNotice?: string;
}

export interface TtsProvider {
  readonly id: string;
  readonly displayName: string;
  supportsLanguage(targetLanguage: string): boolean;
  synthesize(request: TtsSynthesizeRequest): Promise<TtsSynthesizeResult>;
}
