import { describe, expect, it } from "vitest";
import type { DictationHistoryEntry } from "@flow/core";
import {
  LATENCY_TARGET_MS,
  MAX_QUEUED_CLIPS,
  classifyMicrophoneError,
  enqueueAudioRetry,
  isQueueableFailure,
  removeQueuedItem,
  summarizeLatencyTelemetry,
} from "../src/renderer/src/audio/retry-queue.js";
import {
  buildLoginItemOptions,
  computeOsReadinessStatus,
  resolvePrivacySettingsUrl,
  shouldStartHidden,
} from "../src/main/readiness.js";

describe("OS readiness, permissions & launch at login", () => {
  it("builds platform login item options and hidden startup flags", () => {
    expect(buildLoginItemOptions(true, "win32")).toEqual({
      openAtLogin: true,
      args: ["--hidden"],
    });
    expect(buildLoginItemOptions(false, "win32")).toEqual({
      openAtLogin: false,
      args: [],
    });
    expect(buildLoginItemOptions(true, "darwin")).toEqual({
      openAtLogin: true,
    });

    expect(shouldStartHidden(["flow.exe", "--hidden"], "win32", false)).toBe(true);
    expect(shouldStartHidden(["flow"], "darwin", true)).toBe(true);
    expect(shouldStartHidden(["flow.exe"], "win32", false)).toBe(false);
  });

  it("resolves OS privacy settings URLs cleanly per platform", () => {
    expect(resolvePrivacySettingsUrl("microphone", "win32")).toBe(
      "ms-settings:privacy-microphone"
    );
    expect(resolvePrivacySettingsUrl("accessibility", "win32")).toBeUndefined();
    expect(resolvePrivacySettingsUrl("accessibility", "darwin")).toContain(
      "Privacy_Accessibility"
    );
  });

  it("computes OS readiness status accurately for Windows and macOS", () => {
    const winStatus = computeOsReadinessStatus({
      platform: "win32",
      isPackaged: false,
      micPermission: "granted",
      accessibilityGranted: false,
      hotkeyReady: true,
      launchAtLoginSetting: true,
      osLoginItemOpenAtLogin: false,
      hasSpeechKey: true,
      hasTransformKey: true,
    });
    expect(winStatus.accessibilityRequired).toBe(false);
    expect(winStatus.accessibilityGranted).toBe(true);
    expect(winStatus.launchAtLoginActive).toBe(true);

    const macNeedsAcc = computeOsReadinessStatus({
      platform: "darwin",
      isPackaged: true,
      micPermission: "denied",
      accessibilityGranted: false,
      hotkeyReady: false,
      hotkeyError: "Accessibility required",
      launchAtLoginSetting: false,
      osLoginItemOpenAtLogin: false,
      hasSpeechKey: false,
      hasTransformKey: false,
    });
    expect(macNeedsAcc.accessibilityRequired).toBe(true);
    expect(macNeedsAcc.launchAtLoginSupported).toBe(true);
  });
});

describe("microphone error classification & retry queue telemetry", () => {
  it("classifies denied, missing, and busy microphone errors clearly", () => {
    expect(classifyMicrophoneError({ name: "NotAllowedError" })).toMatch(/permission/i);
    expect(classifyMicrophoneError({ name: "NotFoundError" })).toMatch(/no microphone/i);
    expect(classifyMicrophoneError({ name: "NotReadableError" })).toMatch(/busy/i);
  });

  it("queues network/offline failures cleanly up to the queue cap", () => {
    expect(isQueueableFailure("network", true)).toBe(true);
    expect(isQueueableFailure("timeout", true)).toBe(true);
    expect(isQueueableFailure("unauthorized", true)).toBe(false);
    expect(isQueueableFailure("unauthorized", false)).toBe(true);

    let queue = enqueueAudioRetry([], {
      wavBytes: new Uint8Array([1, 2]),
      durationMs: 1200,
      modeChoice: "auto",
      allowAutoInsert: false,
      targetAppLabel: "Flow",
      reason: "Offline",
    }, () => "q1");

    for (let i = 2; i <= MAX_QUEUED_CLIPS + 2; i += 1) {
      queue = enqueueAudioRetry(
        queue,
        {
          wavBytes: new Uint8Array([i]),
          durationMs: 1000,
          modeChoice: "auto",
          allowAutoInsert: false,
          targetAppLabel: "Flow",
          reason: "Offline",
        },
        () => `q${i}`
      );
    }

    expect(queue).toHaveLength(MAX_QUEUED_CLIPS);
    expect(queue[0]?.id).toBe("q3");

    const trimmed = removeQueuedItem(queue, "q4");
    expect(trimmed.map((item) => item.id)).not.toContain("q4");
  });

  it("summarizes rolling latency averages against the 1.5s target", () => {
    const history: DictationHistoryEntry[] = [
      {
        id: "h1",
        rawTranscript: "a",
        finalText: "A.",
        outputLanguage: "en",
        outputScript: "native",
        writingStyle: "casual",
        correctionLevel: "light",
        speechProvider: "Sarvam",
        insertionMethod: "clipboard-paste",
        sttMs: 400,
        transformMs: 300,
        totalMs: 700,
        createdAt: "2026-12-11T00:00:00.000Z",
      },
      {
        id: "h2",
        rawTranscript: "b",
        finalText: "B.",
        outputLanguage: "en",
        outputScript: "native",
        writingStyle: "casual",
        correctionLevel: "light",
        speechProvider: "Sarvam",
        insertionMethod: "clipboard-paste",
        sttMs: 1000,
        transformMs: 800,
        totalMs: LATENCY_TARGET_MS + 300,
        createdAt: "2026-12-11T00:01:00.000Z",
      },
    ];

    const summary = summarizeLatencyTelemetry(history);
    expect(summary.sampleCount).toBe(2);
    expect(summary.avgSttMs).toBe(700);
    expect(summary.avgTransformMs).toBe(550);
    expect(summary.avgTotalMs).toBe(1250);
    expect(summary.targetHitRatePct).toBe(50);
  });
});
