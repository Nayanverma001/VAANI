import { describe, expect, it } from "vitest";
import {
  DEFAULT_EVAL_CASES,
  DEFAULT_EVAL_ROUTES,
  calculateWordAccuracy,
  encodeWavMono16Bit,
  estimateRouteCostUsd,
  formatEvalSummaryMarkdown,
  parseWavMetadata,
} from "../src/index.js";

describe("provider evaluation & benchmark helpers", () => {
  it("parses generated WAV headers accurately", () => {
    const samples = new Float32Array(16_000).fill(0.05); // 1 second @ 16kHz
    const wav = encodeWavMono16Bit(samples, 16_000);
    const meta = parseWavMetadata(wav);

    expect(meta.valid).toBe(true);
    expect(meta.sampleRate).toBe(16_000);
    expect(meta.channels).toBe(1);
    expect(meta.bitsPerSample).toBe(16);
    expect(meta.durationMs).toBe(1000);
  });

  it("scores word accuracy across English, Hinglish, and Indic scripts", () => {
    const exact = calculateWordAccuracy(
      "Let's meet tomorrow morning at 10 AM.",
      "Let's meet tomorrow morning at 10 AM."
    );
    expect(exact.similarityPct).toBe(100);
    expect(exact.exactMatch).toBe(true);

    const partial = calculateWordAccuracy(
      "Hey Nayan open Antigravity today",
      "Hey nain open Antigravity"
    );
    expect(partial.similarityPct).toBe(60);
    expect(partial.edits).toBe(2);

    const hindi = calculateWordAccuracy("कल सुबह मिलते हैं", "कल सुबह मिलते हैं");
    expect(hindi.similarityPct).toBe(100);
  });

  it("estimates per-clip costs transparently and formats Markdown summary tables", () => {
    const sarvamGemini = estimateRouteCostUsd({
      speechProviderId: "sarvam",
      speechDurationMs: 5_000,
      transformProviderId: "gemini",
      inputChars: 800,
      outputChars: 120,
    });
    expect(sarvamGemini.speechUsd).toBeGreaterThan(0);
    expect(sarvamGemini.totalUsd).toBeCloseTo(
      sarvamGemini.speechUsd + sarvamGemini.transformUsd,
      6
    );
    expect(sarvamGemini.totalInr).toBeGreaterThan(0);

    const groqOnly = estimateRouteCostUsd({
      speechProviderId: "groq",
      speechDurationMs: 5_000,
      transformProviderId: "groq",
      inputChars: 800,
      outputChars: 120,
    });
    expect(groqOnly.speechUsd).toBeLessThan(sarvamGemini.speechUsd);

    expect(DEFAULT_EVAL_CASES.length).toBeGreaterThanOrEqual(5);
    expect(DEFAULT_EVAL_ROUTES.length).toBeGreaterThanOrEqual(3);

    const report = formatEvalSummaryMarkdown([
      {
        caseId: "hindi-to-english",
        caseLabel: "1. Hindi -> English",
        routeId: "sarvam-gemini",
        routeLabel: "Route A (Sarvam STT + Gemini 3.5 Flash-Lite)",
        inputSource: "transcript-dry-run",
        ok: true,
        outputText: "Let's meet tomorrow.",
        expectedOutput: "Let's meet tomorrow.",
        sttMs: 0,
        transformMs: 280,
        totalMs: 280,
        skippedTransform: false,
        accuracy: { similarityPct: 100, wordErrorRate: 0, exactMatch: true, referenceWords: 3, edits: 0 },
        estimatedCost: sarvamGemini,
      },
    ]);

    expect(report).toContain("# Flow Provider Evaluation Report");
    expect(report).toContain("Route A (Sarvam STT + Gemini 3.5 Flash-Lite)");
    expect(report).toContain("100%");
  });
});
