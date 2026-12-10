import { describe, expect, it, vi } from "vitest";
import {
  GroqSpeechProvider,
  ProviderError,
  SARVAM_REST_MAX_DURATION_MS,
  SARVAM_STT_ENDPOINT,
  SARVAM_STT_MODEL,
  SarvamSpeechProvider,
  transcribeWithFallback,
} from "../src/index.js";

const SAMPLE_WAV = new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0]);

describe("SarvamSpeechProvider", () => {
  it("sends multipart FormData with saaras:v4 and parses transcript", async () => {
    const fetchMock = vi.fn<typeof fetch>(async (_input, init) => {
      const headers = init?.headers as Record<string, string>;
      expect(headers["api-subscription-key"]).toBe("sk_sarvam_test");

      const form = init?.body as FormData;
      expect(form.get("model")).toBe(SARVAM_STT_MODEL);
      expect(form.get("mode")).toBe("translate");
      expect(form.get("language_code")).toBe("hi-IN");
      expect(form.get("keyterms")).toBe(JSON.stringify(["Antigravity", "Flow"]));
      expect(form.get("file")).toBeInstanceOf(Blob);

      return new Response(
        JSON.stringify({
          request_id: "req_123",
          transcript: "  Hello world  ",
          language_code: "hi-IN",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    });

    const provider = new SarvamSpeechProvider({
      apiKey: "sk_sarvam_test",
      fetchFn: fetchMock,
    });

    const result = await provider.transcribe({
      audioWav: SAMPLE_WAV,
      durationMs: 2500,
      mode: "translate",
      languageHint: "hi-IN",
      keyterms: ["Antigravity", "Flow"],
    });

    expect(fetchMock).toHaveBeenCalledWith(SARVAM_STT_ENDPOINT, expect.any(Object));
    expect(result.text).toBe("Hello world");
    expect(result.detectedLanguage).toBe("hi-IN");
    expect(result.providerId).toBe("sarvam");
    expect(result.requestId).toBe("req_123");
  });

  it("rejects clips exceeding Sarvam REST 30-second limit before calling network", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const provider = new SarvamSpeechProvider({
      apiKey: "sk_sarvam_test",
      fetchFn: fetchMock,
    });

    await expect(
      provider.transcribe({
        audioWav: SAMPLE_WAV,
        durationMs: SARVAM_REST_MAX_DURATION_MS + 1000,
      })
    ).rejects.toMatchObject({
      code: "audio_too_long",
      retryable: true,
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps 429 rate-limit and timeout errors into friendly ProviderErrors", async () => {
    const rateLimitedProvider = new SarvamSpeechProvider({
      apiKey: "sk_sarvam_test",
      fetchFn: async () => new Response("rate limit", { status: 429 }),
    });

    await expect(
      rateLimitedProvider.transcribe({ audioWav: SAMPLE_WAV })
    ).rejects.toMatchObject({
      code: "rate_limited",
      retryable: true,
    });

    const timeoutProvider = new SarvamSpeechProvider({
      apiKey: "sk_sarvam_test",
      fetchFn: async () => {
        const err = new Error("aborted");
        err.name = "AbortError";
        throw err;
      },
    });

    await expect(
      timeoutProvider.transcribe({ audioWav: SAMPLE_WAV })
    ).rejects.toMatchObject({
      code: "timeout",
      retryable: true,
    });
  });
});

describe("GroqSpeechProvider", () => {
  it("sends Bearer auth, whisper-large-v3-turbo, and ISO language code", async () => {
    const fetchMock = vi.fn<typeof fetch>(async (_input, init) => {
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe("Bearer gsk_test");

      const form = init?.body as FormData;
      expect(form.get("model")).toBe("whisper-large-v3-turbo");
      expect(form.get("response_format")).toBe("verbose_json");
      expect(form.get("language")).toBe("ta");

      return new Response(
        JSON.stringify({
          text: "Vanakkam",
          language: "tamil",
        }),
        { status: 200 }
      );
    });

    const provider = new GroqSpeechProvider({
      apiKey: "gsk_test",
      fetchFn: fetchMock,
    });

    const result = await provider.transcribe({
      audioWav: SAMPLE_WAV,
      languageHint: "ta-IN",
    });

    expect(result.text).toBe("Vanakkam");
    expect(result.detectedLanguage).toBe("tamil");
    expect(result.providerId).toBe("groq");
  });
});

describe("transcribeWithFallback", () => {
  it("falls back automatically from Sarvam to Groq when Sarvam fails", async () => {
    const sarvam = new SarvamSpeechProvider({
      apiKey: "sk_test",
      fetchFn: async () => new Response("server down", { status: 503 }),
    });
    const groq = new GroqSpeechProvider({
      apiKey: "gsk_test",
      fetchFn: async () =>
        new Response(JSON.stringify({ text: "Backup transcript", language: "en" }), {
          status: 200,
        }),
    });

    const output = await transcribeWithFallback(
      [sarvam, groq],
      { audioWav: SAMPLE_WAV, durationMs: 1200 },
      "auto"
    );

    expect(output.usedFallback).toBe(true);
    expect(output.result.providerId).toBe("groq");
    expect(output.result.text).toBe("Backup transcript");
    expect(output.fallbackNotice).toContain("Groq Whisper");
    expect(output.attempts).toHaveLength(2);
    expect(output.attempts[0]?.ok).toBe(false);
    expect(output.attempts[1]?.ok).toBe(true);
  });

  it("prioritizes Groq first when preference is global", async () => {
    const sarvam = new SarvamSpeechProvider({
      apiKey: "sk_test",
      fetchFn: async () =>
        new Response(JSON.stringify({ transcript: "Sarvam" }), { status: 200 }),
    });
    const groq = new GroqSpeechProvider({
      apiKey: "gsk_test",
      fetchFn: async () =>
        new Response(JSON.stringify({ text: "Groq first" }), { status: 200 }),
    });

    const output = await transcribeWithFallback(
      [sarvam, groq],
      { audioWav: SAMPLE_WAV, durationMs: 1200 },
      "global"
    );

    expect(output.usedFallback).toBe(false);
    expect(output.result.providerId).toBe("groq");
    expect(output.result.text).toBe("Groq first");
  });

  it("throws missing_key error when no providers are configured", async () => {
    await expect(
      transcribeWithFallback([], { audioWav: SAMPLE_WAV }, "auto")
    ).rejects.toBeInstanceOf(ProviderError);
  });
});
