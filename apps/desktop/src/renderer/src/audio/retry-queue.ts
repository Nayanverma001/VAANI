import type {
  DictationHistoryEntry,
  ProviderFailureCode,
  SpeechMode,
} from "@flow/core";
import type { DictationDebugTelemetry } from "../../../shared/ipc.js";

export interface QueuedAudioItem {
  id: string;
  wavBytes: Uint8Array;
  durationMs: number;
  modeChoice: "auto" | SpeechMode;
  allowAutoInsert: boolean;
  targetAppLabel: string;
  reason: string;
  createdAt: string;
}

export interface TelemetrySummary {
  sampleCount: number;
  avgSttMs: number;
  avgTransformMs: number;
  avgTotalMs: number;
  targetHitRatePct: number;
  latest?: DictationDebugTelemetry;
}

export const MAX_QUEUED_CLIPS = 5;
export const LATENCY_TARGET_MS = 1500;

/**
 * Converts WebAudio / MediaDevices errors into calm, actionable user messages.
 */
export function classifyMicrophoneError(error: unknown): string {
  const errObj = error as { name?: string; message?: string } | undefined;
  const name = errObj?.name ?? "";
  const message = errObj?.message ?? "";
  const lower = `${name} ${message}`.toLowerCase();

  if (
    name === "NotAllowedError" ||
    name === "PermissionDeniedError" ||
    lower.includes("permission denied")
  ) {
    return "Microphone permission was denied. Allow microphone access in OS Privacy Settings and try again.";
  }

  if (
    name === "NotFoundError" ||
    name === "DevicesNotFoundError" ||
    lower.includes("requested device not found")
  ) {
    return "No microphone was found. Connect a microphone, click Refresh, and try again.";
  }

  if (
    name === "NotReadableError" ||
    name === "TrackStartError" ||
    lower.includes("could not start audio source")
  ) {
    return "Your microphone is busy or blocked by another app. Close other recording/call apps and try again.";
  }

  if (message.trim()) {
    return message.trim();
  }

  return "Could not access the microphone. Check your OS sound & privacy settings.";
}

/**
 * Determines whether a failed dictation should be placed into the automatic retry queue
 * (network drops, offline state, timeouts, temporary provider outages/rate limits).
 */
export function isQueueableFailure(
  code: ProviderFailureCode | undefined,
  isOnline: boolean
): boolean {
  if (!isOnline) return true;
  return (
    code === "network" ||
    code === "timeout" ||
    code === "rate_limited" ||
    code === "provider_error"
  );
}

export function enqueueAudioRetry(
  queue: readonly QueuedAudioItem[],
  item: Omit<QueuedAudioItem, "id" | "createdAt">,
  createId: () => string = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
): QueuedAudioItem[] {
  const next: QueuedAudioItem = {
    ...item,
    id: createId(),
    createdAt: new Date().toISOString(),
  };

  const combined = [...queue, next];
  return combined.length > MAX_QUEUED_CLIPS
    ? combined.slice(combined.length - MAX_QUEUED_CLIPS)
    : combined;
}

export function removeQueuedItem(
  queue: readonly QueuedAudioItem[],
  id: string
): QueuedAudioItem[] {
  return queue.filter((item) => item.id !== id);
}

/**
 * Computes rolling latency telemetry metrics from recent local history plus the latest live capture.
 */
export function summarizeLatencyTelemetry(
  history: readonly DictationHistoryEntry[],
  latest?: DictationDebugTelemetry
): TelemetrySummary {
  const windowEntries = history.slice(0, 10);
  if (windowEntries.length === 0) {
    return {
      sampleCount: latest ? 1 : 0,
      avgSttMs: latest?.sttMs ?? 0,
      avgTransformMs: latest?.transformMs ?? 0,
      avgTotalMs: latest?.endToEndMs ?? 0,
      targetHitRatePct: latest
        ? latest.endToEndMs <= LATENCY_TARGET_MS
          ? 100
          : 0
        : 0,
      latest,
    };
  }

  let sttSum = 0;
  let transformSum = 0;
  let totalSum = 0;
  let withinTarget = 0;

  for (const entry of windowEntries) {
    sttSum += entry.sttMs;
    transformSum += entry.transformMs;
    totalSum += entry.totalMs;
    if (entry.totalMs <= LATENCY_TARGET_MS) {
      withinTarget += 1;
    }
  }

  const count = windowEntries.length;
  return {
    sampleCount: count,
    avgSttMs: Math.round(sttSum / count),
    avgTransformMs: Math.round(transformSum / count),
    avgTotalMs: Math.round(totalSum / count),
    targetHitRatePct: Math.round((withinTarget / count) * 100),
    latest,
  };
}
