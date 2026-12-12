import { describe, expect, it } from "vitest";
import {
  DEFAULT_APP_SETTINGS,
  buildTransformPrompt,
  encodeWavMono16Bit,
  parseWavMetadata,
  runDictationPipeline,
  splitWavIntoChunks,
  type SpeechProvider,
  type TextTransformProvider,
} from "../src/index.js";

describe("long-speech WAV chunking & edge-case formatting", () => {
  it("keeps short clips untouched as a single chunk", () => {
    const samples = new Float32Array(16_000 * 5).fill(0.2);
    const wav = encodeWavMono16Bit(samples, 16_000);

    const chunks = splitWavIntoChunks(wav, 24_000);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]?.durationMs).toBe(5_000);
  });

  it("splits long 55s speech cleanly at quiet pause boundaries preserving all samples", () => {
    const sampleRate = 16_000;
    const totalSeconds = 55;
    const samples = new Float32Array(sampleRate * totalSeconds);

    // Fill with steady simulated speech tone
    for (let i = 0; i < samples.length; i += 1) {
      samples[i] = Math.sin(i * 0.05) * 0.35;
    }

    // Create a clear silent pause between 22.8s and 23.4s (within the 1.6s lookback of 24s)
    const silenceStart = Math.floor(22.8 * sampleRate);
    const silenceEnd = Math.floor(23.4 * sampleRate);
    for (let i = silenceStart; i < silenceEnd; i += 1) {
      samples[i] = 0;
    }

    const fullWav = encodeWavMono16Bit(samples, sampleRate);
    const chunks = splitWavIntoChunks(fullWav, 24_000);

    expect(chunks.length).toBe(3);

    // First split should land right inside our silent pause around 22.8s-23.4s
    expect(chunks[0]!.durationMs).toBeGreaterThanOrEqual(22_700);
    expect(chunks[0]!.durationMs).toBeLessThanOrEqual(23_500);

    let totalChunkDuration = 0;
    for (const chunk of chunks) {
      const meta = parseWavMetadata(chunk.wavBytes);
      expect(meta.valid).toBe(true);
      expect(meta.sampleRate).toBe(sampleRate);
      expect(meta.durationMs).toBeLessThanOrEqual(25_000);
      totalChunkDuration += meta.durationMs;
    }

    expect(totalChunkDuration).toBe(55_000);
  });

  it("processes long 55s audio across Sarvam chunks in exact order and forces transform join", async () => {
    const sampleRate = 16_000;
    const samples = new Float32Array(sampleRate * 55).fill(0.15);
    const fullWav = encodeWavMono16Bit(samples, sampleRate);

    let callIndex = 0;
    const observedDurations: number[] = [];
    const sarvamMock: SpeechProvider = {
      id: "sarvam",
      displayName: "Sarvam AI",
      async transcribe(req) {
        callIndex += 1;
        // Must strictly respect Sarvam's 30s single-request limit per chunk
        expect(req.durationMs).toBeLessThanOrEqual(30_000);
        observedDurations.push(req.durationMs ?? 0);
        const myChunk = callIndex;
        // Add tiny inverse delay to prove output stitching still preserves chunk order
        await new Promise((r) => setTimeout(r, (4 - myChunk) * 8));
        return {
          text: `segment-${myChunk}`,
          detectedLanguage: "hi-IN",
          providerId: "sarvam",
          providerName: "Sarvam AI",
          model: "saaras:v4",
          latencyMs: 50,
        };
      },
    };

    let receivedRaw = "";
    const textMock: TextTransformProvider = {
      id: "gemini",
      displayName: "Google Gemini",
      async transform(req) {
        receivedRaw = req.rawText;
        return {
          text: `Stitched: ${req.rawText}`,
          providerId: "gemini",
          providerName: "Google Gemini",
          model: "gemini-3.5-flash-lite",
          latencyMs: 40,
        };
      },
    };

    const output = await runDictationPipeline({
      audioWav: fullWav,
      durationMs: 55_000,
      settings: {
        ...DEFAULT_APP_SETTINGS,
        correctionLevel: "raw",
        outputLanguage: "en",
        providerPreference: "sarvam",
      },
      speechProviders: [sarvamMock],
      textProviders: [textMock],
    });

    expect(observedDurations).toHaveLength(3);
    expect(receivedRaw).toBe("segment-1 segment-2 segment-3");
    expect(output.skippedTransform).toBe(false);
    expect(output.finalText).toBe("Stitched: segment-1 segment-2 segment-3");
  });

  it("includes formatting guidance for URLs, email addresses, and numbers", () => {
    const prompt = buildTransformPrompt("email me at nayan dot verma at gmail dot com", {
      outputLanguage: "en",
      outputScript: "native",
      writingStyle: "professional",
      correctionLevel: "light",
    });

    expect(prompt.systemInstruction).toMatch(/email addresses/i);
    expect(prompt.systemInstruction).toMatch(/URLs/i);
  });
});
