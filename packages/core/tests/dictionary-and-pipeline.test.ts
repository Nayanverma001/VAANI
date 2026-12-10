import { describe, expect, it, vi } from "vitest";
import {
  GEMINI_INTERACTIONS_ENDPOINT,
  GEMINI_TEXT_MODEL,
  GROQ_CHAT_ENDPOINT,
  GROQ_TEXT_MODEL,
  GeminiTextProvider,
  GroqSpeechProvider,
  GroqTextProvider,
  SAME_AS_SPOKEN_CODE,
  SarvamSpeechProvider,
  applyDictionaryReplacements,
  buildKeytermsList,
  buildTransformPrompt,
  chooseSmartSpeechPlan,
  runDictationPipeline,
  type DictionaryEntry,
} from "../src/index.js";

const SAMPLE_WAV = new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0]);

const SAMPLE_DICTIONARY: DictionaryEntry[] = [
  {
    id: "1",
    term: "Antigravity",
    spokenVariants: ["anti gravity", "anti-gravity"],
    autoLearned: false,
    createdAt: "2026-12-10T00:00:00Z",
  },
  {
    id: "2",
    term: "Sarvam AI",
    spokenVariants: ["sarvan ai", "sarwan ai"],
    autoLearned: true,
    createdAt: "2026-12-10T00:00:00Z",
  },
  {
    id: "3",
    term: "AI",
    spokenVariants: [],
    autoLearned: false,
    createdAt: "2026-12-10T00:00:00Z",
  },
];

describe("personal dictionary", () => {
  it("replaces spoken variants and enforces casing without touching substrings inside other words", () => {
    const input = "I am building with anti gravity and sarvan ai on my main chair for ai.";
    const output = applyDictionaryReplacements(input, SAMPLE_DICTIONARY);

    expect(output).toBe(
      "I am building with Antigravity and Sarvam AI on my main chair for AI."
    );
  });

  it("deduplicates keyterms cleanly up to max limit", () => {
    const entries: DictionaryEntry[] = [
      ...SAMPLE_DICTIONARY,
      {
        id: "4",
        term: "antigravity",
        spokenVariants: [],
        autoLearned: false,
        createdAt: "2026-12-10T00:00:00Z",
      },
    ];
    expect(buildKeytermsList(entries, 50)).toEqual(["Antigravity", "Sarvam AI", "AI"]);
  });
});

describe("transform prompt & smart speech routing", () => {
  it("builds prompts for Hindi->English, English->English, and Tamil->Hinglish scenarios", () => {
    const hindiToEnglish = buildTransformPrompt("kal milte hain", {
      outputLanguage: "en",
      outputScript: "native",
      writingStyle: "professional",
      correctionLevel: "light",
      dictionary: SAMPLE_DICTIONARY,
    });
    expect(hindiToEnglish.systemInstruction).toContain("English");
    expect(hindiToEnglish.systemInstruction).toContain("PROFESSIONAL");
    expect(hindiToEnglish.systemInstruction).toContain("Antigravity");

    const tamilToHinglish = buildTransformPrompt("naalai santhippom", {
      outputLanguage: "hi",
      outputScript: "roman",
      writingStyle: "casual",
      correctionLevel: "light",
    });
    expect(tamilToHinglish.systemInstruction).toContain("Hindi");
    expect(tamilToHinglish.systemInstruction).toContain("Roman / Latin script");

    const sameAsSpoken = buildTransformPrompt("um I want to like go home", {
      outputLanguage: SAME_AS_SPOKEN_CODE,
      outputScript: "native",
      writingStyle: "exact",
      correctionLevel: "light",
    });
    expect(sameAsSpoken.systemInstruction).toContain("exact language the user spoke");
    expect(sameAsSpoken.systemInstruction).toContain("EXACT WORDS");
  });

  it("skips extra LLM step for raw Sarvam English translation, but keeps LLM for light cleanup", () => {
    expect(
      chooseSmartSpeechPlan(
        { outputLanguage: "en", outputScript: "native", correctionLevel: "raw" },
        "sarvam"
      )
    ).toEqual({ mode: "translate", canSkipTransform: true });

    expect(
      chooseSmartSpeechPlan(
        { outputLanguage: "en", outputScript: "native", correctionLevel: "light" },
        "sarvam"
      )
    ).toEqual({ mode: "codemix", canSkipTransform: false });
  });
});

describe("GeminiTextProvider & GroqTextProvider", () => {
  it("calls Gemini Interactions API with x-goog-api-key and minimal thinking", async () => {
    const fetchMock = vi.fn<typeof fetch>(async (url, init) => {
      expect(url).toBe(GEMINI_INTERACTIONS_ENDPOINT);
      const headers = init?.headers as Record<string, string>;
      expect(headers["x-goog-api-key"]).toBe("AQ.test_key");

      const body = JSON.parse(init?.body as string) as Record<string, unknown>;
      expect(body["model"]).toBe(GEMINI_TEXT_MODEL);
      expect(body["store"]).toBe(false);
      expect(body["generation_config"]).toEqual({ thinking_level: "minimal" });

      return new Response(
        JSON.stringify({
          steps: [
            {
              type: "model_output",
              content: [{ type: "text", text: '"I will meet you tomorrow."' }],
            },
          ],
        }),
        { status: 200 }
      );
    });

    const gemini = new GeminiTextProvider({ apiKey: "AQ.test_key", fetchFn: fetchMock });
    const res = await gemini.transform({
      rawText: "kal milte hain",
      outputLanguage: "en",
      outputScript: "native",
      writingStyle: "casual",
      correctionLevel: "light",
    });

    expect(res.text).toBe("I will meet you tomorrow.");
    expect(res.model).toBe(GEMINI_TEXT_MODEL);
  });

  it("calls Groq chat completions with qwen3.8 and reasoning_effort none", async () => {
    const fetchMock = vi.fn<typeof fetch>(async (url, init) => {
      expect(url).toBe(GROQ_CHAT_ENDPOINT);
      const body = JSON.parse(init?.body as string) as Record<string, unknown>;
      expect(body["model"]).toBe(GROQ_TEXT_MODEL);
      expect(body["reasoning_effort"]).toBe("none");

      return new Response(
        JSON.stringify({
          choices: [{ message: { content: "Let's meet tomorrow." } }],
        }),
        { status: 200 }
      );
    });

    const groq = new GroqTextProvider({ apiKey: "gsk_test", fetchFn: fetchMock });
    const res = await groq.transform({
      rawText: "kal milte hain",
      outputLanguage: "en",
      outputScript: "native",
      writingStyle: "formal",
      correctionLevel: "polished",
    });

    expect(res.text).toBe("Let's meet tomorrow.");
  });
});

describe("runDictationPipeline", () => {
  it("runs STT -> fallback text transform -> dictionary pass and measures step latency", async () => {
    const sarvam = new SarvamSpeechProvider({
      apiKey: "sk_test",
      fetchFn: async () =>
        new Response(
          JSON.stringify({
            transcript: "anti gravity aur sarvan ai test",
            language_code: "hi-IN",
          }),
          { status: 200 }
        ),
    });

    const geminiDown = new GeminiTextProvider({
      apiKey: "AQ.bad",
      fetchFn: async () => new Response("server error", { status: 503 }),
    });

    const groqBackup = new GroqTextProvider({
      apiKey: "gsk_good",
      fetchFn: async () =>
        new Response(
          JSON.stringify({
            choices: [{ message: { content: "Testing anti gravity and sarvan ai." } }],
          }),
          { status: 200 }
        ),
    });

    const output = await runDictationPipeline({
      audioWav: SAMPLE_WAV,
      durationMs: 1500,
      settings: {
        outputLanguage: "en",
        outputScript: "native",
        writingStyle: "casual",
        correctionLevel: "light",
        providerPreference: "auto",
      },
      dictionary: SAMPLE_DICTIONARY,
      speechProviders: [sarvam],
      textProviders: [geminiDown, groqBackup],
    });

    expect(output.rawTranscript).toBe("anti gravity aur sarvan ai test");
    expect(output.finalText).toBe("Testing Antigravity and Sarvam AI.");
    expect(output.skippedTransform).toBe(false);
    expect(output.usedFallback).toBe(true);
    expect(output.transformProviderId).toBe("groq");
    expect(output.fallbackNotices[0]).toContain("Groq LLM");
    expect(output.latency.totalMs).toBeGreaterThanOrEqual(0);
  });

  it("uses 1-step optimization on raw Sarvam English translation", async () => {
    const sarvam = new SarvamSpeechProvider({
      apiKey: "sk_test",
      fetchFn: async () =>
        new Response(
          JSON.stringify({
            transcript: "anti gravity works great",
            language_code: "hi-IN",
          }),
          { status: 200 }
        ),
    });

    const neverCalledText = {
      id: "gemini",
      displayName: "Google Gemini",
      transform: vi.fn(),
    };

    const output = await runDictationPipeline({
      audioWav: SAMPLE_WAV,
      durationMs: 1000,
      settings: {
        outputLanguage: "en",
        outputScript: "native",
        writingStyle: "casual",
        correctionLevel: "raw",
        providerPreference: "auto",
      },
      dictionary: SAMPLE_DICTIONARY,
      speechProviders: [sarvam],
      textProviders: [neverCalledText],
    });

    expect(neverCalledText.transform).not.toHaveBeenCalled();
    expect(output.skippedTransform).toBe(true);
    expect(output.finalText).toBe("Antigravity works great");
  });

  it("does NOT skip transform if Groq fallback took over for raw English translation", async () => {
    const sarvamDown = new SarvamSpeechProvider({
      apiKey: "sk_test",
      fetchFn: async () => new Response("down", { status: 500 }),
    });
    const groqStt = new GroqSpeechProvider({
      apiKey: "gsk_test",
      fetchFn: async () =>
        new Response(JSON.stringify({ text: "नमस्ते दुनिया", language: "hindi" }), {
          status: 200,
        }),
    });
    const geminiText = new GeminiTextProvider({
      apiKey: "AQ.test",
      fetchFn: async () =>
        new Response(
          JSON.stringify({
            steps: [{ type: "model_output", content: [{ text: "Hello world" }] }],
          }),
          { status: 200 }
        ),
    });

    const output = await runDictationPipeline({
      audioWav: SAMPLE_WAV,
      durationMs: 1000,
      settings: {
        outputLanguage: "en",
        outputScript: "native",
        writingStyle: "casual",
        correctionLevel: "raw",
        providerPreference: "auto",
      },
      speechProviders: [sarvamDown, groqStt],
      textProviders: [geminiText],
    });

    expect(output.skippedTransform).toBe(false);
    expect(output.finalText).toBe("Hello world");
  });
});
