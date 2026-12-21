import { describe, expect, it } from "vitest";
import {
  LocalWhisperSpeechProvider,
  OllamaTextProvider,
  SarvamTtsProvider,
  isAppBlockedForAutocorrect,
  orderSpeechProviders,
  orderTextProviders,
  resolveAutocorrectWord,
  type SpeechProvider,
  type TextTransformProvider,
} from "../src/index.js";

describe("Autocorrect core engine", () => {
  it("fixes common typos while preserving capitalization", () => {
    expect(resolveAutocorrectWord("teh")).toEqual({
      original: "teh",
      replacement: "the",
      reason: "typo",
    });
    expect(resolveAutocorrectWord("Teh")).toEqual({
      original: "Teh",
      replacement: "The",
      reason: "typo",
    });
    expect(resolveAutocorrectWord("RECIEVE")).toEqual({
      original: "RECIEVE",
      replacement: "RECEIVE",
      reason: "typo",
    });
    expect(resolveAutocorrectWord("i")).toEqual({
      original: "i",
      replacement: "I",
      reason: "pronoun",
    });
    expect(resolveAutocorrectWord("Bock")?.replacement).toBe("Block");
    expect(resolveAutocorrectWord("blcok")?.replacement).toBe("block");
    expect(resolveAutocorrectWord("beautyful")?.replacement).toBe("beautiful");
    expect(resolveAutocorrectWord("thankyou")?.replacement).toBe("thank you");
    expect(resolveAutocorrectWord("infront")?.replacement).toBe("in front");
    expect(resolveAutocorrectWord("goodwork")?.replacement).toBe("good work");
    // Valid compound English word must remain untouched
    expect(resolveAutocorrectWord("somewhere")).toBeUndefined();
    expect(resolveAutocorrectWord("somwher")?.replacement).toBe("somewhere");
  });

  it("handles contractions cleanly when enabled and respects toggle", () => {
    expect(resolveAutocorrectWord("dont", { fixContractions: true })?.replacement).toBe("don't");
    expect(resolveAutocorrectWord("im", { fixContractions: true })?.replacement).toBe("I'm");
    expect(resolveAutocorrectWord("dont", { fixContractions: false })).toBeUndefined();
  });

  it("protects Hinglish tokens, acronyms, camelCase, digits, and URLs", () => {
    for (const safe of ["bhai", "kya", "nahi", "nhi", "kr", "theek", "Vaani", "API", "JSON", "fooBar", "v2", "http://x"]) {
      expect(resolveAutocorrectWord(safe)).toBeUndefined();
    }
  });

  it("applies custom dictionary spokenVariants and checks blocked apps", () => {
    const res = resolveAutocorrectWord("vaan", {
      dictionary: [
        {
          id: "d1",
          term: "Vaani",
          spokenVariants: ["vaan"],
          autoLearned: false,
          createdAt: "2026-01-01",
        },
      ],
    });
    expect(res).toEqual({
      original: "vaan",
      replacement: "Vaani",
      reason: "dictionary",
    });

    expect(isAppBlockedForAutocorrect("Code.exe")).toBe(true);
    expect(isAppBlockedForAutocorrect("WindowsTerminal")).toBe(true);
    expect(isAppBlockedForAutocorrect("1Password")).toBe(true);
    expect(isAppBlockedForAutocorrect("Notepad")).toBe(false);
    expect(isAppBlockedForAutocorrect("MyCustomIDE", ["mycustomide"])).toBe(true);
  });
});

describe("Local offline providers & ordering", () => {
  it("prioritizes local providers when preference is local", () => {
    const stt: SpeechProvider[] = [
      { id: "sarvam", displayName: "Sarvam", async transcribe() { throw new Error("unused"); } },
      { id: "local-whisper", displayName: "Local Whisper", async transcribe() { throw new Error("unused"); } },
      { id: "groq", displayName: "Groq", async transcribe() { throw new Error("unused"); } },
    ];
    expect(orderSpeechProviders(stt, "local").map((p) => p.id)).toEqual([
      "local-whisper",
      "sarvam",
      "groq",
    ]);

    const txt: TextTransformProvider[] = [
      { id: "gemini", displayName: "Gemini", async transform() { throw new Error("unused"); } },
      { id: "groq", displayName: "Groq", async transform() { throw new Error("unused"); } },
      { id: "ollama", displayName: "Ollama", async transform() { throw new Error("unused"); } },
    ];
    expect(orderTextProviders(txt, "local").map((p) => p.id)).toEqual([
      "ollama",
      "groq",
      "gemini",
    ]);
  });

  it("calls LocalWhisperSpeechProvider and OllamaTextProvider cleanly", async () => {
    const whisper = new LocalWhisperSpeechProvider({
      endpoint: "http://127.0.0.1:8000/v1/audio/transcriptions",
      fetchFn: async () =>
        new Response(JSON.stringify({ text: "hello local", language: "en" }), { status: 200 }),
    });
    const sttRes = await whisper.transcribe({
      audioWav: new Uint8Array([82, 73, 70, 70]),
      durationMs: 1000,
    });
    expect(sttRes.text).toBe("hello local");
    expect(sttRes.providerId).toBe("local-whisper");

    const ollama = new OllamaTextProvider({
      baseUrl: "http://127.0.0.1:11434",
      model: "qwen2.5:3b",
      fetchFn: async () =>
        new Response(
          JSON.stringify({ message: { content: "<think>plan</think>Clean local output." } }),
          { status: 200 }
        ),
    });
    const txtRes = await ollama.transform({
      rawText: "uh clean local output",
      outputLanguage: "en",
      outputScript: "native",
      writingStyle: "casual",
      correctionLevel: "light",
    });
    expect(txtRes.text).toBe("Clean local output.");
    expect(txtRes.providerId).toBe("ollama");
  });

  it("streams incremental audio chunks via SarvamStreamingTtsClient WebSocket", async () => {
    const { SarvamStreamingTtsClient } = await import("../src/index.js");
    const sent: string[] = [];
    const received: Uint8Array[] = [];
    const chunkB64 = Buffer.from([82, 73, 70, 70, 1, 2]).toString("base64");

    const fakeWs = {
      readyState: 0,
      onopen: null as ((ev: unknown) => void) | null,
      onmessage: null as ((ev: { data: unknown }) => void) | null,
      onerror: null as ((ev: unknown) => void) | null,
      onclose: null as ((ev: unknown) => void) | null,
      send(data: string) {
        sent.push(data);
        if (data.includes('"type":"flush"')) {
          setTimeout(() => {
            fakeWs.onmessage?.({ data: JSON.stringify({ type: "audio", data: { audio: chunkB64 } }) });
            fakeWs.onmessage?.({ data: JSON.stringify({ type: "event", data: { event_type: "completion" } }) });
          }, 5);
        }
      },
      close() {
        fakeWs.readyState = 3;
      },
    };

    const client = new SarvamStreamingTtsClient({
      apiKey: "test-key",
      createWebSocket: (_url, protocols) => {
        expect(protocols).toEqual(["api-subscription-key.test-key"]);
        setTimeout(() => {
          fakeWs.readyState = 1;
          fakeWs.onopen?.({});
        }, 5);
        return fakeWs;
      },
    });

    const ok = await client.stream({
      text: "Hello streaming world",
      targetLanguage: "en",
      speaker: "shubh_enhi_ads",
      onChunk: (bytes) => received.push(bytes),
    });

    expect(ok).toBe(true);
    expect(received).toHaveLength(1);
    expect(received[0]!.slice(0, 4)).toEqual(new Uint8Array([82, 73, 70, 70]));
    expect(sent.some((m) => m.includes('"type":"config"'))).toBe(true);
    expect(sent.some((m) => m.includes('"type":"flush"'))).toBe(true);
    client.dispose();
  });

  it("uses neutral Sarvam synthesis without cloning endpoint", async () => {
    const standardB64 = Buffer.from([82, 73, 70, 70]).toString("base64");
    const calls: string[] = [];

    const tts = new SarvamTtsProvider({
      apiKey: "key",
      fetchFn: async (url) => {
        calls.push(String(url));
        return new Response(JSON.stringify({ audios: [standardB64] }), { status: 200 });
      },
    });
    const res = await tts.synthesize({
      text: "Hello",
      targetLanguage: "en",
      voiceProfile: {
        kind: "neutral",
        speakerName: "shubh_enhi_ads",
      },
    });
    expect(calls).toEqual(["https://api.sarvam.ai/text-to-speech"]);
    expect(res.usedClonedVoice).toBe(false);
  });
});
