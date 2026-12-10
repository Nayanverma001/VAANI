import { describe, expect, it } from "vitest";
import {
  TARGET_AUDIO_SAMPLE_RATE,
  calculateAudioLevels,
  downsampleFloat32,
  encodeWavMono16Bit,
  evaluateRecordedAudio,
} from "../src/index.js";

describe("audio processing & WAV encoding", () => {
  it("computes RMS, peak, and normalized levels", () => {
    const silent = new Float32Array(160);
    expect(calculateAudioLevels(silent)).toEqual({
      rms: 0,
      peak: 0,
      normalizedLevel: 0,
    });

    const tone = new Float32Array([0.5, -0.5, 0.5, -0.5]);
    const levels = calculateAudioLevels(tone);
    expect(levels.rms).toBeCloseTo(0.5, 4);
    expect(levels.peak).toBeCloseTo(0.5, 4);
    expect(levels.normalizedLevel).toBe(1);
  });

  it("rejects empty or too-short clips and silent clips", () => {
    const shortClip = new Float32Array(1600); // 100ms at 16 kHz
    shortClip.fill(0.2);
    expect(evaluateRecordedAudio(shortClip, 16_000)).toMatchObject({
      accepted: false,
      reason: "too_short",
      durationMs: 100,
    });

    const silentClip = new Float32Array(16_000); // 1000ms of silence
    expect(evaluateRecordedAudio(silentClip, 16_000)).toMatchObject({
      accepted: false,
      reason: "silent",
      durationMs: 1000,
    });

    const speechLike = new Float32Array(16_000);
    for (let i = 0; i < speechLike.length; i++) {
      speechLike[i] = Math.sin((2 * Math.PI * 440 * i) / 16_000) * 0.2;
    }
    expect(evaluateRecordedAudio(speechLike, 16_000)).toMatchObject({
      accepted: true,
      reason: "ok",
      durationMs: 1000,
    });
  });

  it("downsamples 48 kHz audio to 16 kHz cleanly", () => {
    const input = new Float32Array(4800);
    for (let i = 0; i < input.length; i++) {
      input[i] = Math.sin((2 * Math.PI * 200 * i) / 48_000);
    }

    const resampled = downsampleFloat32(input, 48_000, TARGET_AUDIO_SAMPLE_RATE);
    expect(resampled.length).toBe(1600);
  });

  it("encodes a valid 16-bit mono PCM WAV header and payload", () => {
    const samples = new Float32Array([0, 0.5, -0.5, 1, -1]);
    const wav = encodeWavMono16Bit(samples, 16_000);

    expect(wav.byteLength).toBe(44 + samples.length * 2);

    const textDecoder = new TextDecoder("ascii");
    expect(textDecoder.decode(wav.slice(0, 4))).toBe("RIFF");
    expect(textDecoder.decode(wav.slice(8, 12))).toBe("WAVE");
    expect(textDecoder.decode(wav.slice(12, 16))).toBe("fmt ");
    expect(textDecoder.decode(wav.slice(36, 40))).toBe("data");

    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
    expect(view.getUint32(4, true)).toBe(36 + samples.length * 2);
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // Mono
    expect(view.getUint32(24, true)).toBe(16_000);
    expect(view.getUint16(34, true)).toBe(16); // 16-bit
    expect(view.getUint32(40, true)).toBe(samples.length * 2);
    expect(view.getInt16(44, true)).toBe(0);
    expect(view.getInt16(48, true)).toBe(-16384);
    expect(view.getInt16(50, true)).toBe(32767);
    expect(view.getInt16(52, true)).toBe(-32768);
  });
});
