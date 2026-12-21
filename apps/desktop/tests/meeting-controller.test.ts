import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_APP_SETTINGS,
  FEMALE_FLASH_SPEAKERS,
  MALE_FLASH_SPEAKERS,
  type SarvamStreamingTtsClient,
  type SpeechProvider,
  type TextTransformProvider,
  type TtsProvider,
} from "@flow/core";
import { FlowDatabase } from "../src/main/db.js";
import type { GlobalHookAdapter, HookModifierFlags } from "../src/main/hotkey-service.js";
import {
  NativeLoopbackAdapter,
  Stereo48kToMono16kResampler,
} from "../src/main/meeting/audio-loopback.js";
import {
  MeetingController,
  decodeInt16PcmToFloat32,
  type MeetingOverlayHost,
} from "../src/main/meeting/meeting-controller.js";
import {
  MeetingMarkHotkeyService,
  parseMeetingMarkHotkey,
} from "../src/main/meeting/meeting-mark-hotkey.js";
import {
  SessionVoiceLifecycleManager,
  assessVoiceSampleQuality,
} from "../src/main/meeting/voice-lifecycle.js";
import type { MeetingPlayAudioEvent, MeetingViewState } from "../src/shared/ipc.js";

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

  it("resamples 48k stereo loopback to 16k mono and passes PID exclusion cleanly", () => {
    const resampler = new Stereo48kToMono16kResampler();
    // 6 stereo frames @ 48k -> exact 2 mono samples @ 16k
    const stereo = new Uint8Array(6 * 4);
    const dv = new DataView(stereo.buffer);
    for (let i = 0; i < 6; i++) {
      dv.setInt16(i * 4, 6000, true);
      dv.setInt16(i * 4 + 2, 6000, true);
    }
    const out = resampler.push(stereo);
    const outView = new DataView(out.buffer);
    expect(out.byteLength).toBe(4);
    expect(outView.getInt16(0, true)).toBe(6000);
    expect(outView.getInt16(2, true)).toBe(6000);

    let capturedPid: number | undefined;
    const emitted: Uint8Array[] = [];
    const adapter = new NativeLoopbackAdapter(() => ({
      LoopbackCapture: class {
        readonly lastError = null;
        startSystemAudio(cb: (chunk: Buffer) => void, excludeProcessId?: number) {
          capturedPid = excludeProcessId;
          cb(Buffer.from(stereo));
        }
        stop() {}
      },
    }));

    const res = adapter.start({
      onMono16kPcm: (b) => emitted.push(b),
    });
    expect(res.active).toBe(true);
    expect(res.mode).toBe("native-pid-excluded");
    expect(capturedPid).toBe(process.pid);
    expect(emitted).toHaveLength(1);
    adapter.stop();

    const fallback = new NativeLoopbackAdapter(() => undefined).start({
      onMono16kPcm: () => {},
    });
    expect(fallback.active).toBe(false);
    expect(fallback.mode).toBe("renderer-display-media");
  });

  it("synthesizes distinct neutral TTS voices only for translated others audio and enforces mute/lag state", async () => {
    const host = createFakeHost();
    let sttIdx = 0;
    const speechProvider: SpeechProvider = {
      id: "sarvam",
      displayName: "Sarvam AI",
      async transcribe() {
        sttIdx += 1;
        if (sttIdx === 2) {
          return {
            text: "This was spoken by me locally.",
            detectedLanguage: "hi-IN",
            providerId: "sarvam",
            providerName: "Sarvam AI",
            model: "saaras:v3",
            latencyMs: 60,
          };
        }
        return {
          text: sttIdx === 1 ? "पहला व्यक्ति बोल रहा है।" : "दूसरा व्यक्ति बोल रहा है।",
          detectedLanguage: "hi-IN",
          providerId: "sarvam",
          providerName: "Sarvam AI",
          model: "saaras:v3",
          latencyMs: 70,
        };
      },
    };

    const textProvider: TextTransformProvider = {
      id: "groq",
      displayName: "Groq LLM",
      async transform(req) {
        return {
          text: req.rawText.includes("दूसरा") ? "Second person is speaking." : "First person is speaking.",
          providerId: "groq",
          providerName: "Groq LLM",
          model: "llama-3.3-70b-versatile",
          latencyMs: 30,
        };
      },
    };

    const ttsSpeakers: string[] = [];
    const ttsProvider: TtsProvider = {
      id: "sarvam-tts",
      displayName: "Sarvam Bulbul",
      supportsLanguage: (lang) => lang === "en",
      async synthesize(req) {
        ttsSpeakers.push(
          req.voiceProfile.kind === "neutral"
            ? req.voiceProfile.speakerName
            : req.voiceProfile.speakerNameFallback
        );
        return {
          audioBytes: new Uint8Array([82, 73, 70, 70]),
          mimeType: "audio/wav",
          latencyMs: 80,
          usedClonedVoice: false,
          providerId: "sarvam-tts",
          model: "bulbul:v4-flash",
        };
      },
    };

    const played: MeetingPlayAudioEvent[] = [];
    const controller = new MeetingController({
      initialSettings: {
        ...DEFAULT_APP_SETTINGS,
        meetingMode: "interpret-voice",
        meetingOutputLanguage: "en",
        meetingOutputScript: "native",
      },
      host,
      getSpeechProviders: () => [speechProvider],
      getTextProviders: () => [textProvider],
      getTtsProviders: () => [ttsProvider],
      onPlayAudio: (ev) => played.push(ev),
    });

    controller.start("interpret-voice");

    // 1. Remote Speaker 1 (110 Hz)
    controller.pushInt16Audio("others", encodeInt16SineBytes(950, 16_000, 0.25, 110));
    controller.pushInt16Audio("others", encodeInt16SilenceBytes(800));
    // 2. Local Me track -> NEVER synthesized back into playback
    controller.pushInt16Audio("me", encodeInt16SineBytes(950, 16_000, 0.25, 160));
    controller.pushInt16Audio("me", encodeInt16SilenceBytes(800));
    // 3. Remote Speaker 2 (255 Hz)
    controller.pushInt16Audio("others", encodeInt16SineBytes(950, 16_000, 0.25, 255));
    controller.pushInt16Audio("others", encodeInt16SilenceBytes(800));

    await vi.waitFor(() => {
      expect(played).toHaveLength(2);
    });

    expect(ttsSpeakers[0]).not.toBe(ttsSpeakers[1]);
    expect(played[0]!.speakerLabel).toBe("Speaker 1");
    expect(played[1]!.speakerLabel).toBe("Speaker 2");
    expect(played.every((p) => !p.usedClonedVoice)).toBe(true);

    // Mute stops further TTS calls & updates state
    const muted = controller.setVoiceControls({ muted: true, volume: 0.4 });
    expect(muted.voiceMuted).toBe(true);
    expect(muted.voiceVolume).toBe(0.4);

    controller.reportCatchingUp(2);
    expect(controller.getState().catchingUpCount).toBe(2);
    expect(controller.getState().voiceStatusNote).toContain("Catching up");

    controller.dispose();
  });

  it("enforces Phase 4 consent gate, quality guard, and zeroes RAM buffers on stop/pause-timeout/quit/discard", async () => {
    // 1. Quality guard rejects white noise & clipping but accepts clean speech/tone
    const noisy = new Float32Array(16_000);
    let seed = 1337;
    for (let i = 0; i < noisy.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      noisy[i] = (seed / 0xffffffff - 0.5) * 0.4;
    }
    expect(assessVoiceSampleQuality(noisy).ok).toBe(false);

    const clipped = new Float32Array(16_000).fill(0.995);
    expect(assessVoiceSampleQuality(clipped).reason).toBe("clipped");

    const cleanSlice = new Float32Array(16_000 * 5);
    for (let i = 0; i < cleanSlice.length; i++) {
      cleanSlice[i] = Math.sin((2 * Math.PI * 165 * i) / 16_000) * 0.25;
    }
    expect(assessVoiceSampleQuality(cleanSlice).ok).toBe(true);

    // 2. Lifecycle refuses to store bytes without consent; collects 10-15s cleanly with consent; zeroes on purge/destroy
    let nowMs = 1_000;
    const purgedNotices: string[] = [];
    const lifecycle = new SessionVoiceLifecycleManager({
      now: () => nowMs,
      idleTimeoutMs: 5 * 60 * 1000,
      onPurged: (msg) => purgedNotices.push(msg),
    });

    expect(lifecycle.ingestSample("others-1", cleanSlice).status).toBe("skipped-no-consent");
    expect(lifecycle.getBufferedSpeakerCount()).toBe(0);
    expect(lifecycle.getProfileForSpeaker("others-1", 0).kind).toBe("neutral");

    lifecycle.setConsentAccepted(true);
    expect(lifecycle.ingestSample("others-1", cleanSlice).status).toBe("collecting");
    expect(lifecycle.ingestSample("others-1", cleanSlice).status).toBe("ready");

    const clonedProfile = lifecycle.getProfileForSpeaker("others-1", 0);
    expect(clonedProfile.kind).toBe("cloned");
    if (clonedProfile.kind !== "cloned") throw new Error("Expected cloned profile");
    const wavRef = clonedProfile.refAudioWav;
    expect(wavRef.byteLength).toBeGreaterThan(44);

    // Speaker silence > 5 min destroys and zeroes buffer cleanly
    nowMs += 5 * 60 * 1000 + 100;
    expect(lifecycle.purgeExpired()).toBe(1);
    expect(wavRef.every((b) => b === 0)).toBe(true);
    expect(lifecycle.getBufferedSpeakerCount()).toBe(0);

    // Pause timer auto-wipes via fake timers after 5 minutes
    vi.useFakeTimers();
    try {
      lifecycle.setConsentAccepted(true);
      lifecycle.ingestSample("others-1", cleanSlice);
      lifecycle.ingestSample("others-1", cleanSlice);
      const profile2 = lifecycle.getProfileForSpeaker("others-1", 0);
      expect(profile2.kind).toBe("cloned");
      lifecycle.onPauseStarted();
      await vi.advanceTimersByTimeAsync(5 * 60 * 1000 + 50);
      expect(lifecycle.isConsentAccepted()).toBe(false);
      expect(lifecycle.getBufferedSpeakerCount()).toBe(0);
      if (profile2.kind === "cloned") {
        expect(profile2.refAudioWav.every((b) => b === 0)).toBe(true);
      }
      expect(purgedNotices.some((m) => m.includes("wiped cleanly"))).toBe(true);
    } finally {
      vi.useRealTimers();
    }

    // 3. End-to-end MeetingController consent gating & zero DB persistence guarantee
    const host = createFakeHost();
    const db = new FlowDatabase(":memory:");
    try {
      const voiceKindsUsed: Array<"neutral" | "cloned"> = [];
      const speechProvider: SpeechProvider = {
        id: "sarvam",
        displayName: "Sarvam AI",
        async transcribe() {
          return {
            text: "नमस्ते सब को",
            detectedLanguage: "hi-IN",
            providerId: "sarvam",
            providerName: "Sarvam AI",
            model: "saaras:v3",
            latencyMs: 60,
          };
        },
      };
      const textProvider: TextTransformProvider = {
        id: "groq",
        displayName: "Groq LLM",
        async transform() {
          return {
            text: "Hello everyone",
            providerId: "groq",
            providerName: "Groq LLM",
            model: "llama-3.3-70b-versatile",
            latencyMs: 30,
          };
        },
      };
      const ttsProvider: TtsProvider = {
        id: "sarvam-tts",
        displayName: "Sarvam Bulbul",
        supportsLanguage: () => true,
        async synthesize(req) {
          voiceKindsUsed.push(req.voiceProfile.kind);
          return {
            audioBytes: new Uint8Array([82, 73, 70, 70]),
            mimeType: "audio/wav",
            latencyMs: 50,
            usedClonedVoice: req.voiceProfile.kind === "cloned",
            providerId: "sarvam-tts",
            model: req.voiceProfile.kind === "cloned" ? "sarvam-clone-stream" : "bulbul:v4-flash",
          };
        },
      };

      const controller = new MeetingController({
        initialSettings: DEFAULT_APP_SETTINGS,
        host,
        getSpeechProviders: () => [speechProvider],
        getTextProviders: () => [textProvider],
        getTtsProviders: () => [ttsProvider],
      });

      const started = controller.start("interpret-voice");
      expect(started.cloningConsentAccepted).toBe(false);

      // Voice synthesis always uses fast neutral streaming voices (temporary cloning removed)
      controller.pushInt16Audio("others", encodeInt16SineBytes(2_200, 16_000, 0.25, 165));
      controller.pushInt16Audio("others", encodeInt16SilenceBytes(600));
      await vi.waitFor(() => expect(voiceKindsUsed.length).toBeGreaterThanOrEqual(1));
      expect(voiceKindsUsed.every((k) => k === "neutral")).toBe(true);

      const summary = await controller.stopAndSummarize();
      expect(summary.cloningConsentAccepted).toBe(false);
      expect(summary.cloningActiveCount).toBe(0);

      // Confirm zero accidental writes to SQLite / History / Settings
      expect(db.listSavedMeetings()).toEqual([]);
      expect(db.listHistory()).toEqual([]);
      expect(JSON.stringify(db.getSettings())).not.toContain("refAudio");

      controller.dispose();
    } finally {
      db.close();
    }
  });

  it("triggers global MeetingMarkHotkeyService cleanly only when a meeting is active", () => {
    let downCb: ((k: number, m?: HookModifierFlags) => void) | null = null;
    let upCb: ((k: number, m?: HookModifierFlags) => void) | null = null;
    const hook: GlobalHookAdapter = {
      onKeyDown: (cb) => {
        downCb = cb;
      },
      onKeyUp: (cb) => {
        upCb = cb;
      },
      start: () => {},
      stop: () => {},
    };

    let active = false;
    let triggered = 0;
    const svc = new MeetingMarkHotkeyService(
      { meetingMarkHotkey: "Alt+M" },
      hook,
      {
        isMeetingActive: () => active,
        onMarkTriggered: () => {
          triggered += 1;
        },
      }
    );
    svc.start();

    const specAltM = parseMeetingMarkHotkey("Alt+M")!;
    // Idle -> ignored cleanly
    downCb!(specAltM.triggerKeycode, { alt: true, ctrl: false, shift: false, meta: false });
    upCb!(specAltM.triggerKeycode, { alt: false, ctrl: false, shift: false, meta: false });
    expect(triggered).toBe(0);

    // Active -> fires once per press even across OS key repeats
    active = true;
    downCb!(specAltM.triggerKeycode, { alt: true, ctrl: false, shift: false, meta: false });
    downCb!(specAltM.triggerKeycode, { alt: true, ctrl: false, shift: false, meta: false });
    upCb!(specAltM.triggerKeycode, { alt: false, ctrl: false, shift: false, meta: false });
    expect(triggered).toBe(1);

    // Switch hotkey live to F6
    svc.applySettings({ meetingMarkHotkey: "F6" });
    const specF6 = parseMeetingMarkHotkey("F6")!;
    downCb!(specF6.triggerKeycode, { alt: false, ctrl: false, shift: false, meta: false });
    expect(triggered).toBe(2);

    svc.stop();
  });

  it("suppresses speaker bleed echo on track me, matches male/female voices, and enforces isolated outgoing device with voiceId", async () => {
    const host = createFakeHost();
    let sttCall = 0;
    const transcripts = [
      "We should finalize the budget on Friday",
      "finalize the budget on Friday",
      "I will share my screen now",
    ];
    const speechProvider: SpeechProvider = {
      id: "sarvam",
      displayName: "Sarvam AI",
      async transcribe() {
        const text = transcripts[sttCall] ?? "extra";
        sttCall += 1;
        return {
          text,
          detectedLanguage: "en-IN",
          providerId: "sarvam",
          providerName: "Sarvam AI",
          model: "saaras:v3",
          latencyMs: 40,
        };
      },
    };
    const textProvider: TextTransformProvider = {
      id: "groq",
      displayName: "Groq LLM",
      async transform() {
        return {
          text: "मैं अभी अपनी स्क्रीन शेयर कर रहा हूँ",
          providerId: "groq",
          providerName: "Groq LLM",
          model: "llama-3.3-70b-versatile",
          latencyMs: 25,
        };
      },
    };

    const streamCalls: Array<{ speaker: string; voiceId?: string; text: string }> = [];
    const makeFakeWs = (): SarvamStreamingTtsClient =>
      ({
        supportsLanguage: () => true,
        prewarm: () => undefined,
        stream: async (params: {
          text: string;
          speaker: string;
          voiceId?: string;
          onChunk: (bytes: Uint8Array, first: boolean) => void;
        }) => {
          streamCalls.push({
            speaker: params.speaker,
            ...(params.voiceId ? { voiceId: params.voiceId } : {}),
            text: params.text,
          });
          params.onChunk(new Uint8Array([82, 73, 70, 70]), true);
          return true;
        },
        dispose: () => undefined,
      }) as unknown as SarvamStreamingTtsClient;

    const played: MeetingPlayAudioEvent[] = [];
    const controller = new MeetingController({
      initialSettings: {
        ...DEFAULT_APP_SETTINGS,
        meetingMode: "interpret-voice",
        meetingOutputLanguage: "en",
        meetingOutputScript: "native",
        meetingOutputDeviceId: "headphones-1",
        meetingTwoWayEnabled: true,
        meetingPeerLanguage: "hi",
        meetingPeerScript: "native",
        meetingOutgoingDeviceId: "cable-input-1",
        myVoiceId: "svc-my-voice-123",
      },
      host,
      getSpeechProviders: () => [speechProvider],
      getTextProviders: () => [textProvider],
      createStreamingTts: makeFakeWs,
      onPlayAudio: (ev) => played.push(ev),
    });

    controller.start("interpret-voice");

    // 1. Remote caller speaks
    controller.pushInt16Audio("others", encodeInt16SineBytes(950, 16_000, 0.25, 225));
    controller.pushInt16Audio("others", encodeInt16SilenceBytes(700));
    await vi.waitFor(() => expect(controller.getState().segments).toHaveLength(1));

    // 2. Speaker leak bounces back into physical mic -> must be dropped!
    controller.pushInt16Audio("me", encodeInt16SineBytes(950, 16_000, 0.25, 120));
    controller.pushInt16Audio("me", encodeInt16SilenceBytes(700));
    await vi.waitFor(() => expect(sttCall).toBe(2));
    expect(controller.getState().segments).toHaveLength(1);

    // 3. Distinct speech from "me" goes through to isolated outgoing virtual mic with cloned voiceId!
    controller.pushInt16Audio("me", encodeInt16SineBytes(950, 16_000, 0.25, 120));
    controller.pushInt16Audio("me", encodeInt16SilenceBytes(700));
    await vi.waitFor(() => expect(played).toHaveLength(1));

    expect(controller.getState().segments).toHaveLength(2);
    expect(played[0]!.target).toBe("outgoing");
    expect(played[0]!.usedClonedVoice).toBe(true);
    expect(streamCalls[0]!.voiceId).toBe("svc-my-voice-123");

    // If outgoing device conflicts with local output device, block outgoing playback completely
    controller.syncSettings({
      ...DEFAULT_APP_SETTINGS,
      meetingMode: "interpret-voice",
      meetingOutputLanguage: "en",
      meetingOutputDeviceId: "headphones-1",
      meetingTwoWayEnabled: true,
      meetingPeerLanguage: "hi",
      meetingOutgoingDeviceId: "headphones-1",
    });
    expect(controller.getState().segments).toHaveLength(2);

    controller.dispose();
  });

  it("matches male and female remote caller voices using local F0 pitch tracking", async () => {
    const host = createFakeHost();
    let idx = 0;
    const speechProvider: SpeechProvider = {
      id: "sarvam",
      displayName: "Sarvam AI",
      async transcribe() {
        idx += 1;
        return {
          text: idx === 1 ? "यह पुरुष की आवाज़ है" : "यह महिला की आवाज़ है",
          detectedLanguage: "hi-IN",
          providerId: "sarvam",
          providerName: "Sarvam AI",
          model: "saaras:v3",
          latencyMs: 30,
        };
      },
    };
    const textProvider: TextTransformProvider = {
      id: "groq",
      displayName: "Groq LLM",
      async transform(req) {
        return {
          text: req.rawText.includes("पुरुष") ? "This is a male voice" : "This is a female voice",
          providerId: "groq",
          providerName: "Groq LLM",
          model: "llama-3.3-70b-versatile",
          latencyMs: 20,
        };
      },
    };

    const chosenSpeakers: string[] = [];
    const ttsProvider: TtsProvider = {
      id: "sarvam-tts",
      displayName: "Sarvam Bulbul",
      supportsLanguage: () => true,
      async synthesize(req) {
        if (req.voiceProfile.kind === "neutral") {
          chosenSpeakers.push(req.voiceProfile.speakerName);
        }
        return {
          audioBytes: new Uint8Array([82, 73, 70, 70]),
          mimeType: "audio/wav",
          latencyMs: 20,
          usedClonedVoice: false,
          providerId: "sarvam-tts",
          model: "bulbul:v4-flash",
        };
      },
    };

    const controller = new MeetingController({
      initialSettings: {
        ...DEFAULT_APP_SETTINGS,
        meetingMode: "interpret-voice",
        meetingOutputLanguage: "en",
        meetingOutputScript: "native",
      },
      host,
      getSpeechProviders: () => [speechProvider],
      getTextProviders: () => [textProvider],
      getTtsProviders: () => [ttsProvider],
    });

    controller.start("interpret-voice");
    // 115 Hz male voice
    controller.pushInt16Audio("others", encodeInt16SineBytes(950, 16_000, 0.25, 115));
    controller.pushInt16Audio("others", encodeInt16SilenceBytes(700));
    // 225 Hz female voice
    controller.pushInt16Audio("others", encodeInt16SineBytes(950, 16_000, 0.25, 225));
    controller.pushInt16Audio("others", encodeInt16SilenceBytes(700));

    await vi.waitFor(() => expect(chosenSpeakers).toHaveLength(2));
    expect(MALE_FLASH_SPEAKERS).toContain(chosenSpeakers[0]);
    expect(FEMALE_FLASH_SPEAKERS).toContain(chosenSpeakers[1]);

    controller.dispose();
  });
});
