import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_APP_SETTINGS,
  type SpeechProvider,
  type TextTransformProvider,
} from "@flow/core";
import { FlowDatabase } from "../src/main/db.js";
import {
  MeetingController,
  decodeInt16PcmToFloat32,
  type MeetingOverlayHost,
} from "../src/main/meeting/meeting-controller.js";
import type { MeetingViewState } from "../src/shared/ipc.js";

function encodeInt16SineBytes(
  durationMs: number,
  sampleRate = 16_000,
  amp = 0.25,
  freqHz = 220
): Uint8Array {
  const count = Math.floor((sampleRate * durationMs) / 1000);
  const out = new Uint8Array(count * 2);
  const view = new DataView(out.buffer);
  for (let i = 0; i < count; i++) {
    const val = Math.sin((2 * Math.PI * freqHz * i) / sampleRate) * amp;
    view.setInt16(i * 2, Math.round(val * 32767), true);
  }
  return out;
}

function encodeInt16SilenceBytes(durationMs: number, sampleRate = 16_000): Uint8Array {
  const count = Math.floor((sampleRate * durationMs) / 1000);
  return new Uint8Array(count * 2);
}

function createFakeHost(): MeetingOverlayHost & {
  visible: boolean;
  states: MeetingViewState[];
} {
  let visible = false;
  const states: MeetingViewState[] = [];
  return {
    get visible() {
      return visible;
    },
    states,
    showOverlay() {
      visible = true;
    },
    hide() {
      visible = false;
    },
    isVisible() {
      return visible;
    },
    sendState(state) {
      states.push(state);
    },
  };
}

describe("MeetingController & opt-in persistence", () => {
  it("decodes Int16 PCM to normalized Float32 cleanly", () => {
    const buf = new Uint8Array(6);
    const view = new DataView(buf.buffer);
    view.setInt16(0, 0, true);
    view.setInt16(2, 16384, true);
    view.setInt16(4, -32768, true);

    const decoded = decodeInt16PcmToFloat32(buf);
    expect(decoded).toHaveLength(3);
    expect(decoded[0]).toBe(0);
    expect(decoded[1]).toBeCloseTo(0.5, 4);
    expect(decoded[2]).toBe(-1);
  });

  it("handles dual-track live capture, pause/resume, important marks, rename, summary, and discard", async () => {
    const host = createFakeHost();
    let callCount = 0;
    const speechProvider: SpeechProvider = {
      id: "sarvam",
      displayName: "Sarvam AI",
      async transcribe() {
        callCount += 1;
        return {
          text: callCount === 1 ? "We should finalize the budget Friday." : "Agreed, I will share numbers.",
          detectedLanguage: "en",
          providerId: "sarvam",
          providerName: "Sarvam AI",
          model: "saaras:v3",
          latencyMs: 120,
        };
      },
    };

    const textProvider: TextTransformProvider = {
      id: "gemini",
      displayName: "Google Gemini",
      async transform() {
        return {
          text: JSON.stringify({
            shortSummary: "Aligned on Friday budget review.",
            highlights: ["Budget deadline locked for Friday"],
            decisions: ["Finalize budget on Friday"],
            actionItems: [{ task: "Share numbers", owner: "Me" }],
            openQuestions: [],
          }),
          providerId: "gemini",
          providerName: "Google Gemini",
          model: "gemini-2.5-flash-lite",
          latencyMs: 90,
        };
      },
    };

    const broadcasts: MeetingViewState[] = [];
    const controller = new MeetingController({
      initialSettings: DEFAULT_APP_SETTINGS,
      host,
      getSpeechProviders: () => [speechProvider],
      getTextProviders: () => [textProvider],
      onStateBroadcast: (s) => broadcasts.push(s),
    });

    const started = controller.start("transcribe");
    expect(started.status).toBe("live");
    expect(host.visible).toBe(true);

    // Other participant speaks
    controller.pushInt16Audio("others", encodeInt16SineBytes(950));
    controller.pushInt16Audio("others", encodeInt16SilenceBytes(800));

    await vi.waitFor(() => {
      expect(controller.getState().segments).toHaveLength(1);
    });

    // Mark first segment important and rename speaker
    const firstId = controller.getState().segments[0]!.id;
    controller.toggleImportant(firstId);
    controller.renameSpeaker("others-1", "Aarav");
    expect(controller.getState().segments[0]!.markedImportant).toBe(true);
    expect(controller.getState().segments[0]!.speakerLabel).toBe("Aarav");

    // Pause blocks subsequent incoming frames while paused
    expect(controller.pause().status).toBe("paused");
    controller.pushInt16Audio("me", encodeInt16SineBytes(950));
    controller.pushInt16Audio("me", encodeInt16SilenceBytes(800));
    expect(controller.getState().segments).toHaveLength(1);

    // Resume and let Me speak
    expect(controller.resume().status).toBe("live");
    controller.pushInt16Audio("me", encodeInt16SineBytes(950));
    controller.pushInt16Audio("me", encodeInt16SilenceBytes(800));

    await vi.waitFor(() => {
      expect(controller.getState().segments).toHaveLength(2);
    });
    expect(controller.getState().segments[1]!.speakerLabel).toBe("Me");

    // Stop and summarize
    const summaryState = await controller.stopAndSummarize();
    expect(summaryState.status).toBe("summary");
    expect(host.visible).toBe(false);
    expect(summaryState.summary?.shortSummary).toBe("Aligned on Friday budget review.");
    expect(summaryState.summary?.decisions).toEqual(["Finalize budget on Friday"]);

    const md = controller.exportMarkdown();
    expect(md).toContain("**Aarav**");
    expect(md).toContain("[IMPORTANT]");

    // Privacy invariant: SQLite stays empty unless user explicitly saves
    const db = new FlowDatabase(":memory:");
    try {
      expect(db.listSavedMeetings()).toEqual([]);

      const record = controller.buildRecordForSave();
      expect(record).toBeDefined();
      db.saveMeetingRecord(record!);
      controller.markSavedRecordId(record!.id);

      const listed = db.listSavedMeetings();
      expect(listed).toHaveLength(1);
      expect(listed[0]!.summary?.shortSummary).toBe("Aligned on Friday budget review.");

      db.deleteSavedMeeting(record!.id);
      expect(db.listSavedMeetings()).toEqual([]);
    } finally {
      db.close();
    }

    // Discard wipes memory state cleanly
    const discarded = controller.discard();
    expect(discarded.status).toBe("idle");
    expect(discarded.segments).toEqual([]);
    expect(discarded.summary).toBeUndefined();
    expect(broadcasts.length).toBeGreaterThan(2);
    controller.dispose();
  });

  it("interprets foreign phrases with previous context, skips matching language, and separates remote speakers", async () => {
    const host = createFakeHost();
    let sttCount = 0;
    const speechProvider: SpeechProvider = {
      id: "sarvam",
      displayName: "Sarvam AI",
      async transcribe() {
        sttCount += 1;
        if (sttCount === 1) {
          return {
            text: "हम कल नया वर्जन लॉन्च करेंगे।",
            detectedLanguage: "hi-IN",
            providerId: "sarvam",
            providerName: "Sarvam AI",
            model: "saaras:v3",
            latencyMs: 90,
          };
        }
        return {
          text: "Sounds great to me.",
          detectedLanguage: "en-IN",
          providerId: "sarvam",
          providerName: "Sarvam AI",
          model: "saaras:v3",
          latencyMs: 85,
        };
      },
    };

    const transformRequests: string[] = [];
    const textProvider: TextTransformProvider = {
      id: "groq",
      displayName: "Groq LLM",
      async transform(req) {
        transformRequests.push(req.promptOverride?.userPrompt ?? req.rawText);
        return {
          text: "We will launch the new version tomorrow.",
          providerId: "groq",
          providerName: "Groq LLM",
          model: "llama-3.3-70b-versatile",
          latencyMs: 40,
        };
      },
    };

    const controller = new MeetingController({
      initialSettings: {
        ...DEFAULT_APP_SETTINGS,
        meetingMode: "interpret-captions",
        meetingOutputLanguage: "en",
        meetingOutputScript: "native",
      },
      host,
      getSpeechProviders: () => [speechProvider],
      getTextProviders: () => [textProvider],
    });

    controller.start("interpret-captions");

    // Remote Speaker 1 (110 Hz voice) speaks Hindi
    controller.pushInt16Audio("others", encodeInt16SineBytes(950, 16_000, 0.25, 110));
    controller.pushInt16Audio("others", encodeInt16SilenceBytes(800));

    // Remote Speaker 2 (255 Hz voice) speaks English -> already matches target "en", skip translation!
    controller.pushInt16Audio("others", encodeInt16SineBytes(950, 16_000, 0.25, 255));
    controller.pushInt16Audio("others", encodeInt16SilenceBytes(800));

    await vi.waitFor(() => {
      expect(controller.getState().segments).toHaveLength(2);
    });

    const segments = controller.getState().segments;
    expect(segments[0]!.speakerLabel).toBe("Speaker 1");
    expect(segments[0]!.translatedText).toBe("We will launch the new version tomorrow.");
    expect(segments[0]!.skippedTranslation).toBeUndefined();

    expect(segments[1]!.speakerLabel).toBe("Speaker 2");
    expect(segments[1]!.translatedText).toBeUndefined();
    expect(segments[1]!.skippedTranslation).toBe(true);
    expect(transformRequests).toHaveLength(1);

    // Live output target switch updates snapshot immediately
    const switched = controller.updateOutputTarget("hi", "roman");
    expect(switched.outputLanguage).toBe("hi");
    expect(switched.outputScript).toBe("roman");

    controller.dispose();
  });
});
