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
} from "@flow/core";
import type { MeetingViewState } from "../../shared/ipc.js";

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
  private collapsed = false;
  private savedRecordId: string | undefined;
  private queue: Promise<void> = Promise.resolve();
  private disposed = false;

  constructor(private readonly deps: MeetingControllerDeps) {
    this.settings = { ...deps.initialSettings };
  }

  getState(): MeetingViewState {
    const snap = this.session.getSnapshot();
    return {
      ...snap,
      collapsed: this.collapsed,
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
    this.collapsed = false;
    this.savedRecordId = undefined;

    this.session.startNewSession({
      mode: chosenMode,
      outputLanguage: resolved.outputLanguage,
      outputScript: resolved.outputScript,
    });
    this.deps.host.showOverlay();
    return this.emit();
  }

  pause(): MeetingViewState {
    const current = this.session.getSnapshot();
    if (current.status === "live") {
      this.flushSegmenter(this.meSegmenter);
      this.flushSegmenter(this.othersSegmenter);
      this.session.setStatus("paused");
      return this.emit();
    }
    return this.getState();
  }

  resume(): MeetingViewState {
    const current = this.session.getSnapshot();
    if (current.status === "paused") {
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

      this.session.addSegment({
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
    } catch (error) {
      const userMessage =
        error instanceof ProviderError
          ? error.userMessage
          : "Speech transcription paused briefly due to network or key error.";
      this.session.setStatus(this.session.getSnapshot().status, userMessage);
      this.emit();
    }
  }

  async stopAndSummarize(): Promise<MeetingViewState> {
    const snap = this.session.getSnapshot();
    if (snap.status === "idle" || snap.status === "summary") {
      return this.getState();
    }

    this.flushSegmenter(this.meSegmenter);
    this.flushSegmenter(this.othersSegmenter);
    this.session.setStatus("summarizing");
    this.deps.host.hide();
    this.emit();

    await this.queue;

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
    return this.emit();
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
    this.meSegmenter.reset();
    this.othersSegmenter.reset();
    this.diarizer.reset();
    this.savedRecordId = undefined;
    this.collapsed = false;
    this.session.clear();
    this.deps.host.hide();
    return this.emit();
  }

  dispose(): void {
    this.disposed = true;
    this.meSegmenter.reset();
    this.othersSegmenter.reset();
    this.diarizer.reset();
    this.session.clear();
    this.deps.host.hide();
  }
}
