import { describe, expect, it } from "vitest";
import {
  DEFAULT_APP_SETTINGS,
  MeetingAudioSegmenter,
  MeetingSessionModel,
  parseAndValidateSummaryJson,
  resolveEffectiveMeetingOutput,
  summarizeMeetingWithFallback,
  type TextTransformProvider,
} from "../src/index.js";

function makeSineFrames(durationMs: number, sampleRate = 16_000, amp = 0.25): Float32Array {
  const count = Math.floor((sampleRate * durationMs) / 1000);
  const out = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    out[i] = Math.sin((2 * Math.PI * 220 * i) / sampleRate) * amp;
  }
  return out;
}

function makeSilenceFrames(durationMs: number, sampleRate = 16_000): Float32Array {
  return new Float32Array(Math.floor((sampleRate * durationMs) / 1000));
}

describe("MeetingAudioSegmenter", () => {
  it("ignores silence, commits a spoken phrase after silence pause, and splits long monologues cleanly", () => {
    const seg = new MeetingAudioSegmenter({
      track: "others",
      silenceCommitMs: 600,
      maxPhraseMs: 4_000,
      minSpeechMs: 400,
    });

    // Pure silence emits nothing
    expect(seg.push(makeSilenceFrames(800))).toEqual([]);

    // 1.2s of speech + 700ms pause -> emits 1 phrase WAV
    const first = seg.push(makeSineFrames(1_200));
    expect(first).toEqual([]);
    const afterPause = seg.push(makeSilenceFrames(700));
    expect(afterPause).toHaveLength(1);
    expect(afterPause[0]!.track).toBe("others");
    expect(afterPause[0]!.durationMs).toBeGreaterThanOrEqual(1_100);
    expect(afterPause[0]!.wavBytes.slice(0, 4)).toEqual(
      new Uint8Array([82, 73, 70, 70]) // "RIFF"
    );

    // 4.5s continuous speech splits cleanly at maxPhraseMs cap without exceeding 30s RAM limit
    const monologue = seg.push(makeSineFrames(4_500));
    expect(monologue.length).toBeGreaterThanOrEqual(1);
    expect(seg.maxBufferSamples).toBeLessThanOrEqual(16_000 * 30);

    seg.reset();
    expect(seg.flush()).toBeUndefined();
  });
});

describe("MeetingSessionModel & output target", () => {
  it("tracks Me vs Speaker labels, important marks, renames, and Markdown export", () => {
    const resolved = resolveEffectiveMeetingOutput({
      ...DEFAULT_APP_SETTINGS,
      outputLanguage: "hi",
      outputScript: "roman",
      meetingOutputLanguage: "follow",
      meetingOutputScript: "native",
    });
    expect(resolved).toEqual({ outputLanguage: "hi", outputScript: "roman" });

    const session = new MeetingSessionModel();
    session.startNewSession({
      mode: "transcribe",
      outputLanguage: "en",
      outputScript: "native",
      title: "Product Sync",
      nowMs: 1_000,
    });

    const seg1 = session.addSegment({
      track: "others",
      originalText: "Let us ship Friday.",
      detectedLanguage: "en",
      startedAtMs: 0,
      endedAtMs: 2_000,
      latencyMs: 900,
    });
    const seg2 = session.addSegment({
      track: "me",
      originalText: "Sounds good, I will handle tests.",
      detectedLanguage: "en",
      startedAtMs: 2_200,
      endedAtMs: 4_100,
      latencyMs: 750,
    });

    expect(seg1.speakerLabel).toBe("Speaker 1");
    expect(seg2.speakerLabel).toBe("Me");

    session.toggleMarkImportant(seg1.id);
    session.renameSpeaker("others-1", "Rahul");

    const snap = session.getSnapshot();
    expect(snap.segments[0]!.markedImportant).toBe(true);
    expect(snap.segments[0]!.speakerLabel).toBe("Rahul");
    expect(snap.avgDelayMs).toBe(825);

    const md = session.exportMarkdown();
    expect(md).toContain("# Product Sync");
    expect(md).toContain("**Rahul**");
    expect(md).toContain("[IMPORTANT]");
  });
});

describe("Meeting summary JSON validation & fallback", () => {
  it("validates structured JSON, strips think tags, and retries once if first output is malformed", async () => {
    const direct = parseAndValidateSummaryJson(
      `<think>hmm</think>\`\`\`json\n{"shortSummary":"Good sync.","highlights":["Ship Friday"],"decisions":["Use Sarvam"],"actionItems":[{"task":"Send deck","owner":"Nayan"}],"openQuestions":[]}\n\`\`\``
    );
    expect(direct?.decisions).toEqual(["Use Sarvam"]);
    expect(direct?.actionItems[0]).toEqual({ task: "Send deck", owner: "Nayan" });

    let calls = 0;
    const provider: TextTransformProvider = {
      id: "gemini",
      displayName: "Google Gemini",
      async transform() {
        calls += 1;
        if (calls === 1) {
          return {
            text: "Not JSON yet!",
            providerId: "gemini",
            providerName: "Google Gemini",
            model: "gemini-2.5-flash-lite",
            latencyMs: 10,
          };
        }
        return {
          text: JSON.stringify({
            shortSummary: "Agreed on Friday release.",
            highlights: ["Important scope locked"],
            decisions: ["Friday launch"],
            actionItems: [{ task: "Run eval" }],
            openQuestions: ["Who owns docs?"],
          }),
          providerId: "gemini",
          providerName: "Google Gemini",
          model: "gemini-2.5-flash-lite",
          latencyMs: 12,
        };
      },
    };

    const result = await summarizeMeetingWithFallback(
      {
        segments: [
          {
            speakerLabel: "Speaker 1",
            text: "Let us launch Friday and run eval.",
            markedImportant: true,
            offsetLabel: "00:02",
          },
        ],
        outputLanguage: "en",
        outputScript: "native",
      },
      [provider]
    );

    expect(calls).toBe(2);
    expect(result.summary.shortSummary).toBe("Agreed on Friday release.");
    expect(result.summary.failedNote).toBeUndefined();
  });

  it("returns clean failedNote fallback if retry also returns invalid JSON", async () => {
    const badProvider: TextTransformProvider = {
      id: "groq",
      displayName: "Groq LLM",
      async transform() {
        return {
          text: "broken output",
          providerId: "groq",
          providerName: "Groq LLM",
          model: "llama-3.3-70b-versatile",
          latencyMs: 5,
        };
      },
    };

    const res = await summarizeMeetingWithFallback(
      {
        segments: [
          {
            speakerLabel: "Me",
            text: "Testing fallback.",
            markedImportant: false,
            offsetLabel: "00:00",
          },
        ],
        outputLanguage: "en",
        outputScript: "native",
      },
      [badProvider]
    );

    expect(res.summary.failedNote).toContain("Summary failed");
  });
});
