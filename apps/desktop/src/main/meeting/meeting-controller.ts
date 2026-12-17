import {
  AcousticSpeakerDiarizer,
  MeetingAudioSegmenter,
  MeetingSessionModel,
  ProviderError,
  interpretSegmentWithFallback,
  resolveEffectiveMeetingOutput,
  summarizeMeetingWithFallback,
  transcribeWithFallback,
  type AppSettings,
  type MeetingMode,
  type MeetingTrackRole,
  type OutputScript,
  type SavedMeetingRecord,
  type SegmentedPhrase,
  type SpeechProvider,
  type TextTransformProvider,
  type TtsProvider,
} from "@flow/core";
import type { MeetingPlayAudioEvent, MeetingViewState } from "../../shared/ipc.js";
import type { NativeLoopbackAdapter } from "./audio-loopback.js";
import { SessionVoiceLifecycleManager } from "./voice-lifecycle.js";

export function decodeInt16PcmToFloat32(bytes: Uint8Array): Float32Array {
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const out = new Float32Array(sampleCount);
  const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  for (let i = 0; i < sampleCount; i++) {
    out[i] = view.getInt16(i * 2, true) / 32768;
  }
  return out;
}

export interface MeetingOverlayHost {
  showOverlay(): void;
  hide(): void;
  isVisible(): boolean;
  setContentHeight?(heightPx: number): void;
  moveBy?(dx: number, dy: number): void;
  sendState(state: MeetingViewState): void;
}

type MeetingSettingsSlice = Pick<
  AppSettings,
  | "outputLanguage"
  | "outputScript"
  | "providerPreference"
  | "meetingMode"
  | "meetingOutputLanguage"
  | "meetingOutputScript"
  | "theme"
  | "fontStyle"
  | "accentColor"
  | "lowPowerVisuals"
>;

export interface MeetingControllerDeps {
  initialSettings: MeetingSettingsSlice;
  host: MeetingOverlayHost;
  getSpeechProviders: () => readonly SpeechProvider[];
  getTextProviders: () => readonly TextTransformProvider[];
  getTtsProviders?: () => readonly TtsProvider[];
  loopbackAdapter?: NativeLoopbackAdapter;
  onPlayAudio?: (payload: MeetingPlayAudioEvent) => void;
  onStateBroadcast?: (state: MeetingViewState) => void;
}

/**
 * Coordinates dual-track live meeting transcription, memory-only phrase chunking,
 * the non-focusing live captions overlay, and post-meeting JSON summary generation.
 */
export class MeetingController {
  private settings: MeetingSettingsSlice;
  private readonly session = new MeetingSessionModel();
  private readonly meSegmenter = new MeetingAudioSegmenter({ track: "me" });
  private readonly othersSegmenter = new MeetingAudioSegmenter({ track: "others" });
  private readonly diarizer = new AcousticSpeakerDiarizer();
  private readonly voiceLifecycle: SessionVoiceLifecycleManager;
  private collapsed = false;
  private loopbackMode: "native-pid-excluded" | "renderer-display-media" =
    "renderer-display-media";
  private voiceMuted = false;
  private voiceVolume = 0.9;
  private voiceStatusNote: string | undefined;
  private voiceDeletionStatus: string | undefined;
  private catchingUpCount = 0;
  private savedRecordId: string | undefined;
  private queue: Promise<void> = Promise.resolve();
  private disposed = false;

  constructor(private readonly deps: MeetingControllerDeps) {
    this.settings = { ...deps.initialSettings };
    this.voiceLifecycle = new SessionVoiceLifecycleManager({
      onPurged: (msg) => {
        if (!this.disposed) {
          this.voiceDeletionStatus = msg;
          this.emit();
        }
      },
    });
  }

  private refreshVoiceAvailability(mode: MeetingMode, targetLanguage: string): void {
    if (mode !== "interpret-voice") {
      this.voiceStatusNote = undefined;
      return;
    }
    const ttsProviders = this.deps.getTtsProviders?.() ?? [];
    if (ttsProviders.length === 0) {
      this.voiceStatusNote =
        "Add a Sarvam API key in Settings for voice output — live captions remain active.";
      return;
    }
    if (!ttsProviders.some((p) => p.supportsLanguage(targetLanguage))) {
      this.voiceStatusNote =
        "Voice playback currently supports Indian languages & English — captions remain active.";
      return;
    }
    this.voiceStatusNote = undefined;
  }

  getState(): MeetingViewState {
    const snap = this.session.getSnapshot();
    return {
      ...snap,
      collapsed: this.collapsed,
      loopbackMode: this.loopbackMode,
      voiceMuted: this.voiceMuted,
      voiceVolume: this.voiceVolume,
      cloningConsentAccepted: this.voiceLifecycle.isConsentAccepted(),
      cloningActiveCount: this.voiceLifecycle.getActiveClonedSpeakerCount(),
      ...(this.voiceStatusNote ? { voiceStatusNote: this.voiceStatusNote } : {}),
      ...(this.voiceDeletionStatus
        ? { voiceDeletionStatus: this.voiceDeletionStatus }
        : {}),
      catchingUpCount: this.catchingUpCount,
      ...(this.savedRecordId ? { savedRecordId: this.savedRecordId } : {}),
      theme: this.settings.theme,
      fontStyle: this.settings.fontStyle,
      accentColor: this.settings.accentColor,
      lowPowerVisuals: this.settings.lowPowerVisuals,
    };
  }

  private emit(): MeetingViewState {
    const state = this.getState();
    this.deps.host.sendState(state);
    this.deps.onStateBroadcast?.(state);
    return state;
  }

  syncSettings(next: MeetingSettingsSlice): void {
    this.settings = { ...next };
    const resolved = resolveEffectiveMeetingOutput(next);
    this.session.setOutputTarget(resolved.outputLanguage, resolved.outputScript);
    this.emit();
  }

  start(modeOverride?: MeetingMode): MeetingViewState {
    const chosenMode = modeOverride ?? this.settings.meetingMode;
    const resolved = resolveEffectiveMeetingOutput(this.settings);
    this.meSegmenter.reset();
    this.othersSegmenter.reset();
    this.diarizer.reset();
    this.voiceLifecycle.destroyAll();
    this.collapsed = false;
    this.savedRecordId = undefined;
    this.voiceMuted = false;
    this.voiceDeletionStatus = undefined;
    this.catchingUpCount = 0;
    this.refreshVoiceAvailability(chosenMode, resolved.outputLanguage);

    this.session.startNewSession({
      mode: chosenMode,
      outputLanguage: resolved.outputLanguage,
      outputScript: resolved.outputScript,
    });

    if (this.deps.loopbackAdapter) {
      const res = this.deps.loopbackAdapter.start({
        onMono16kPcm: (bytes) => {
          this.pushInt16Audio("others", bytes);
        },
        onFailure: (reason) => {
          this.loopbackMode = "renderer-display-media";
          this.session.setStatus(
            this.session.getSnapshot().status,
            `System loopback changed (${reason}).`
          );
          this.emit();
        },
      });
      this.loopbackMode = res.mode;
    } else {
      this.loopbackMode = "renderer-display-media";
    }

    this.deps.host.showOverlay();
    return this.emit();
  }

  pause(): MeetingViewState {
    const current = this.session.getSnapshot();
    if (current.status === "live") {
      this.flushSegmenter(this.meSegmenter);
      this.flushSegmenter(this.othersSegmenter);
      this.voiceLifecycle.onPauseStarted();
      this.session.setStatus("paused");
      return this.emit();
    }
    return this.getState();
  }

  resume(): MeetingViewState {
    const current = this.session.getSnapshot();
    if (current.status === "paused") {
      this.voiceLifecycle.onResume();
      this.session.setStatus("live");
      return this.emit();
    }
    return this.getState();
  }

  setCollapsed(collapsed: boolean): void {
    this.collapsed = collapsed;
    this.emit();
  }

  pushInt16Audio(track: MeetingTrackRole, rawBytes: Uint8Array): void {
    const current = this.session.getSnapshot();
    if (current.status !== "live" || this.disposed) return;

    const pcm = decodeInt16PcmToFloat32(rawBytes);
    const segmenter = track === "me" ? this.meSegmenter : this.othersSegmenter;
    const phrases = segmenter.push(pcm);
    for (const phrase of phrases) {
      this.enqueuePhrase(phrase);
    }
  }

  private flushSegmenter(segmenter: MeetingAudioSegmenter): void {
    const tail = segmenter.flush();
    if (tail) {
      this.enqueuePhrase(tail);
    }
    segmenter.reset();
  }

  private enqueuePhrase(phrase: SegmentedPhrase): void {
    this.queue = this.queue
      .then(async () => {
        if (this.disposed) return;
        const status = this.session.getSnapshot().status;
        if (status !== "live" && status !== "paused" && status !== "summarizing") {
          return;
        }
        await this.processPhrase(phrase);
      })
      .catch(() => {
        // Keep queue alive cleanly across transient errors
      });
  }

  private async processPhrase(phrase: SegmentedPhrase): Promise<void> {
    const providers = this.deps.getSpeechProviders();
    const startedAt = Date.now();
    try {
      const output = await transcribeWithFallback(
        providers,
        {
          audioWav: phrase.wavBytes,
          durationMs: phrase.durationMs,
          mode: "codemix",
        },
        this.settings.providerPreference
      );

      const text = output.result.text.trim();
      if (!text) return;

      const latestSnap = this.session.getSnapshot();
      if (latestSnap.status === "idle") return;

      const detectedLang = output.result.detectedLanguage ?? "auto";
      const speakerId =
        phrase.track === "me"
          ? "me"
          : this.diarizer.identifySpeaker(phrase.pcmSamples);

      if (
        latestSnap.mode === "interpret-voice" &&
        phrase.track === "others" &&
        this.voiceLifecycle.isConsentAccepted()
      ) {
        const ingest = this.voiceLifecycle.ingestSample(speakerId, phrase.pcmSamples);
        if (
          ingest.status === "rejected-quality" &&
          this.voiceLifecycle.hasQualityWarning(speakerId)
        ) {
          this.voiceStatusNote =
            "Audio noisy or unclear for cloning — using neutral voice.";
        }
      }

      let translatedText: string | undefined;
      let skippedTranslation = false;
      let errorNote: string | undefined;

      if (latestSnap.mode !== "transcribe") {
        const interpreted = await interpretSegmentWithFallback(
          {
            text,
            detectedLanguage: detectedLang,
            targetLanguage: latestSnap.outputLanguage,
            targetScript: latestSnap.outputScript,
            previousSegments: this.session.getRecentContext(3),
            preference: this.settings.providerPreference,
          },
          this.deps.getTextProviders()
        );
        translatedText = interpreted.translatedText;
        skippedTranslation = interpreted.skippedTranslation;
        errorNote = interpreted.errorNote;
      }

      const added = this.session.addSegment({
        track: phrase.track,
        speakerId,
        originalText: text,
        translatedText,
        detectedLanguage: detectedLang,
        startedAtMs: phrase.startedAtMs,
        endedAtMs: phrase.endedAtMs,
        latencyMs: Date.now() - startedAt,
        skippedTranslation,
        errorNote,
      });
      this.emit();

      // Phase 3: Neutral voice synthesis only for non-Me translated utterances in voice mode
      if (
        latestSnap.mode === "interpret-voice" &&
        !this.voiceMuted &&
        phrase.track === "others" &&
        !skippedTranslation &&
        translatedText &&
        this.session.getSnapshot().status === "live"
      ) {
        await this.synthesizeAndPlay({
          segmentId: added.id,
          speakerId: added.speakerId,
          speakerLabel: added.speakerLabel,
          text: translatedText,
          targetLanguage: latestSnap.outputLanguage,
          outputScript: latestSnap.outputScript,
        });
      }
    } catch (error) {
      const userMessage =
        error instanceof ProviderError
          ? error.userMessage
          : "Speech transcription paused briefly due to network or key error.";
      this.session.setStatus(this.session.getSnapshot().status, userMessage);
      this.emit();
    }
  }

  private async synthesizeAndPlay(params: {
    segmentId: string;
    speakerId: string;
    speakerLabel: string;
    text: string;
    targetLanguage: string;
    outputScript: OutputScript;
  }): Promise<void> {
    const providers = this.deps.getTtsProviders?.() ?? [];
    const provider = providers.find((p) => p.supportsLanguage(params.targetLanguage));
    if (!provider) return;

    const remoteSpeakers = this.session
      .getSnapshot()
      .speakers.filter((s) => s.role === "others");
    const slotIndex = Math.max(
      0,
      remoteSpeakers.findIndex((s) => s.id === params.speakerId)
    );

    try {
      const voiceProfile = this.voiceLifecycle.getProfileForSpeaker(
        params.speakerId,
        slotIndex
      );
      const synthesized = await provider.synthesize({
        text: params.text,
        targetLanguage: params.targetLanguage,
        outputScript: params.outputScript,
        voiceProfile,
      });

      if (synthesized.fallbackNotice) {
        this.voiceStatusNote = synthesized.fallbackNotice;
        this.emit();
      }

      if (this.disposed || this.voiceMuted || this.session.getSnapshot().status !== "live") {
        synthesized.audioBytes.fill(0);
        return;
      }

      this.deps.onPlayAudio?.({
        id: `${params.segmentId}-tts`,
        segmentId: params.segmentId,
        speakerId: params.speakerId,
        speakerLabel: params.speakerLabel,
        audioBytes: synthesized.audioBytes,
        mimeType: synthesized.mimeType,
        enqueuedAtMs: Date.now(),
        usedClonedVoice: synthesized.usedClonedVoice,
      });
    } catch (error) {
      this.voiceStatusNote =
        error instanceof ProviderError
          ? error.userMessage
          : "Voice synthesis paused briefly — captions stay active.";
      this.emit();
    }
  }

  async stopAndSummarize(): Promise<MeetingViewState> {
    const snap = this.session.getSnapshot();
    if (snap.status === "idle" || snap.status === "summary") {
      return this.getState();
    }

    this.deps.loopbackAdapter?.stop();
    this.loopbackMode = "renderer-display-media";
    this.flushSegmenter(this.meSegmenter);
    this.flushSegmenter(this.othersSegmenter);
    this.session.setStatus("summarizing");
    this.deps.host.hide();
    this.emit();

    await this.queue;

    const destroyed = this.voiceLifecycle.destroyAll();
    if (destroyed.message) {
      this.voiceDeletionStatus = destroyed.message;
    }

    const readySnap = this.session.getSnapshot();
    const summaryRes = await summarizeMeetingWithFallback(
      {
        segments: this.session.getSummaryInputs(),
        outputLanguage: readySnap.outputLanguage,
        outputScript: readySnap.outputScript,
        preference: this.settings.providerPreference,
      },
      this.deps.getTextProviders()
    );

    this.session.setSummary(summaryRes.summary);
    this.session.setStatus("summary");
    return this.emit();
  }

  toggleImportant(segmentId?: string): MeetingViewState {
    if (this.session.toggleMarkImportant(segmentId)) {
      return this.emit();
    }
    return this.getState();
  }

  renameSpeaker(speakerId: string, newName: string): MeetingViewState {
    if (this.session.renameSpeaker(speakerId, newName)) {
      return this.emit();
    }
    return this.getState();
  }

  updateOutputTarget(outputLanguage: string, outputScript: OutputScript): MeetingViewState {
    this.session.setOutputTarget(outputLanguage, outputScript);
    this.refreshVoiceAvailability(this.session.getSnapshot().mode, outputLanguage);
    return this.emit();
  }

  setVoiceControls(controls: { muted?: boolean; volume?: number }): MeetingViewState {
    if (controls.muted !== undefined) {
      this.voiceMuted = controls.muted;
    }
    if (controls.volume !== undefined) {
      this.voiceVolume = Math.max(0, Math.min(1, controls.volume));
    }
    return this.emit();
  }

  setCloningConsent(accepted: boolean): MeetingViewState {
    this.voiceLifecycle.setConsentAccepted(accepted);
    if (accepted) {
      this.voiceDeletionStatus = undefined;
      this.voiceStatusNote =
        "Session voice cloning enabled (collecting 10–15 s clean speech per speaker).";
    } else {
      this.voiceStatusNote =
        "Using neutral voices — temporary cloning buffers cleared.";
    }
    return this.emit();
  }

  reportCatchingUp(droppedCount: number): void {
    this.catchingUpCount += droppedCount;
    this.voiceStatusNote = `Catching up — skipped ${this.catchingUpCount} older voice ${this.catchingUpCount === 1 ? "phrase" : "phrases"}.`;
    this.emit();
  }

  exportMarkdown(): string {
    return this.session.exportMarkdown();
  }

  buildRecordForSave(): SavedMeetingRecord | undefined {
    return this.session.toSavedRecord();
  }

  markSavedRecordId(id: string): MeetingViewState {
    this.savedRecordId = id;
    return this.emit();
  }

  discard(): MeetingViewState {
    this.deps.loopbackAdapter?.stop();
    this.loopbackMode = "renderer-display-media";
    this.meSegmenter.reset();
    this.othersSegmenter.reset();
    this.diarizer.reset();
    const destroyed = this.voiceLifecycle.destroyAll();
    this.savedRecordId = undefined;
    this.collapsed = false;
    this.voiceStatusNote = undefined;
    this.voiceDeletionStatus = destroyed.message;
    this.catchingUpCount = 0;
    this.session.clear();
    this.deps.host.hide();
    return this.emit();
  }

  dispose(): void {
    this.disposed = true;
    this.deps.loopbackAdapter?.stop();
    this.voiceLifecycle.destroyAll();
    this.meSegmenter.reset();
    this.othersSegmenter.reset();
    this.diarizer.reset();
    this.session.clear();
    this.deps.host.hide();
  }
}
