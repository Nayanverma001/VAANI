import {
  AcousticSpeakerDiarizer,
  MeetingAudioSegmenter,
  MeetingSessionModel,
  ProviderError,
  SpeakerGenderTracker,
  interpretSegmentWithFallback,
  resolveEffectiveMeetingOutput,
  selectSpeakerByGender,
  summarizeMeetingWithFallback,
  transcribeWithFallback,
  type AppSettings,
  type MeetingMode,
  type MeetingTrackRole,
  type OutputScript,
  type SarvamStreamingTtsClient,
  type SavedMeetingRecord,
  type SegmentedPhrase,
  type SpeechProvider,
  type TextTransformProvider,
  type TtsProvider,
  type VoiceGender,
} from "@flow/core";
import type { MeetingPlayAudioEvent, MeetingViewState } from "../../shared/ipc.js";
import type { NativeLoopbackAdapter } from "./audio-loopback.js";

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

const ECHO_MEMORY_TTL_MS = 8_000;
const ECHO_OVERLAP_THRESHOLD = 0.55;

function tokenizeForEchoCheck(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 0);
}

type MeetingSettingsSlice = Pick<
  AppSettings,
  | "outputLanguage"
  | "outputScript"
  | "providerPreference"
  | "meetingMode"
  | "meetingOutputLanguage"
  | "meetingOutputScript"
  | "meetingOutputDeviceId"
  | "meetingTwoWayEnabled"
  | "meetingPeerLanguage"
  | "meetingPeerScript"
  | "meetingOutgoingDeviceId"
  | "myVoiceId"
  | "myVoiceName"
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
  createStreamingTts?: () => SarvamStreamingTtsClient | undefined;
  loopbackAdapter?: NativeLoopbackAdapter;
  onPlayAudio?: (payload: MeetingPlayAudioEvent) => void;
  onStateBroadcast?: (state: MeetingViewState) => void;
}

/**
 * Coordinates dual-track live meeting transcription, parallel STT/LLM pipelines,
 * warm Sarvam WebSocket streaming TTS (with automatic REST fallback),
 * neutral distinct speaker voices, and clean chronologically merged post-meeting notes.
 */
export class MeetingController {
  private settings: MeetingSettingsSlice;
  private readonly session = new MeetingSessionModel();
  private readonly meSegmenter = new MeetingAudioSegmenter({ track: "me" });
  private readonly othersSegmenter = new MeetingAudioSegmenter({ track: "others" });
  private readonly diarizer = new AcousticSpeakerDiarizer();
  private readonly genderTracker = new SpeakerGenderTracker();
  private recentLocalUtterances: Array<{
    tokens: Set<string>;
    normalized: string;
    atMs: number;
  }> = [];
  private streamingLocal: SarvamStreamingTtsClient | null = null;
  private streamingOutgoing: SarvamStreamingTtsClient | null = null;
  private collapsed = false;
  private loopbackMode: "native-pid-excluded" | "renderer-display-media" =
    "renderer-display-media";
  private voiceMuted = false;
  private voiceVolume = 0.9;
  private voiceStatusNote: string | undefined;
  private catchingUpCount = 0;
  private savedRecordId: string | undefined;
  private meQueue: Promise<void> = Promise.resolve();
  private othersQueue: Promise<void> = Promise.resolve();
  private ttsLocalQueue: Promise<void> = Promise.resolve();
  private ttsOutgoingQueue: Promise<void> = Promise.resolve();
  private disposed = false;

  constructor(private readonly deps: MeetingControllerDeps) {
    this.settings = { ...deps.initialSettings };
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

  private ensureStreamingClients(mode: MeetingMode, targetLang: string): void {
    this.disposeStreamingClients();
    if (mode !== "interpret-voice" || !this.deps.createStreamingTts) {
      return;
    }
    const localClient = this.deps.createStreamingTts();
    if (localClient) {
      this.streamingLocal = localClient;
      localClient.prewarm(targetLang, selectSpeakerByGender("unknown", 0, "bulbul:v4-flash"));
    }
    if (this.hasIsolatedOutgoingDevice()) {
      const outClient = this.deps.createStreamingTts();
      if (outClient) {
        this.streamingOutgoing = outClient;
        // Only prewarm neutral socket; cloned-voice WS opens lazily with voice_id
        if (!this.settings.myVoiceId?.trim()) {
          outClient.prewarm(
            this.settings.meetingPeerLanguage,
            selectSpeakerByGender("unknown", 1, "bulbul:v4-flash")
          );
        }
      }
    }
  }

  private hasIsolatedOutgoingDevice(): boolean {
    if (!this.settings.meetingTwoWayEnabled) return false;
    const outDev = this.settings.meetingOutgoingDeviceId?.trim();
    const localDev = this.settings.meetingOutputDeviceId?.trim() || "default";
    return Boolean(
      outDev &&
        outDev !== "none" &&
        outDev !== "default" &&
        outDev !== localDev
    );
  }

  private recordLocalPlaybackText(text: string): void {
    const words = tokenizeForEchoCheck(text);
    if (words.length === 0) return;
    const now = Date.now();
    this.pruneRecentLocalUtterances(now);
    this.recentLocalUtterances.push({
      tokens: new Set(words),
      normalized: words.join(" "),
      atMs: now,
    });
    if (this.recentLocalUtterances.length > 24) {
      this.recentLocalUtterances.shift();
    }
  }

  private pruneRecentLocalUtterances(now: number): void {
    this.recentLocalUtterances = this.recentLocalUtterances.filter(
      (entry) => now - entry.atMs <= ECHO_MEMORY_TTL_MS
    );
  }

  private isLikelyEchoOfLocalPlayback(text: string): boolean {
    const now = Date.now();
    this.pruneRecentLocalUtterances(now);
    if (this.recentLocalUtterances.length === 0) return false;

    const words = tokenizeForEchoCheck(text);
    if (words.length === 0) return false;
    const normalized = words.join(" ");

    for (const entry of this.recentLocalUtterances) {
      if (words.length === 1) {
        if (
          normalized.length >= 5 &&
          entry.normalized === normalized &&
          now - entry.atMs <= 2_500
        ) {
          return true;
        }
        continue;
      }

      let overlapCount = 0;
      for (const word of words) {
        if (entry.tokens.has(word)) {
          overlapCount += 1;
        }
      }
      if (overlapCount / words.length >= ECHO_OVERLAP_THRESHOLD) {
        return true;
      }
    }
    return false;
  }

  private disposeStreamingClients(): void {
    this.streamingLocal?.dispose();
    this.streamingLocal = null;
    this.streamingOutgoing?.dispose();
    this.streamingOutgoing = null;
  }

  getState(): MeetingViewState {
    const snap = this.session.getSnapshot();
    return {
      ...snap,
      collapsed: this.collapsed,
      loopbackMode: this.loopbackMode,
      voiceMuted: this.voiceMuted,
      voiceVolume: this.voiceVolume,
      cloningConsentAccepted: false,
      cloningActiveCount: 0,
      cloningProgressPct: 0,
      twoWayEnabled: this.settings.meetingTwoWayEnabled,
      peerLanguage: this.settings.meetingPeerLanguage,
      ...(this.voiceStatusNote ? { voiceStatusNote: this.voiceStatusNote } : {}),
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
    this.genderTracker.reset();
    this.recentLocalUtterances = [];
    this.collapsed = false;
    this.savedRecordId = undefined;
    this.voiceMuted = false;
    this.catchingUpCount = 0;
    this.refreshVoiceAvailability(chosenMode, resolved.outputLanguage);
    this.ensureStreamingClients(chosenMode, resolved.outputLanguage);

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
      if (!res.active && res.reason) {
        this.session.setStatus(this.session.getSnapshot().status, res.reason);
      }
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
    const task = async () => {
      if (this.disposed) return;
      const status = this.session.getSnapshot().status;
      if (status !== "live" && status !== "paused" && status !== "summarizing") {
        return;
      }
      await this.processPhrase(phrase);
    };

    if (phrase.track === "me") {
      this.meQueue = this.meQueue.then(task).catch(() => {});
    } else {
      this.othersQueue = this.othersQueue.then(task).catch(() => {});
    }
  }

  private getLiveInterpretationPreference() {
    return this.settings.providerPreference === "auto"
      ? "global"
      : this.settings.providerPreference;
  }

  private enqueueTts(target: "local" | "outgoing", task: () => Promise<void>): void {
    if (target === "outgoing") {
      this.ttsOutgoingQueue = this.ttsOutgoingQueue.then(task).catch(() => {});
    } else {
      this.ttsLocalQueue = this.ttsLocalQueue.then(task).catch(() => {});
    }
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
          timeoutMs: 7_500,
        },
        this.settings.providerPreference
      );

      const text = output.result.text.trim();
      if (!text) return;

      const latestSnap = this.session.getSnapshot();
      if (latestSnap.status === "idle") return;

      // Drop speaker bleed picked up by physical mic so remote callers never hear themselves
      if (phrase.track === "me" && this.isLikelyEchoOfLocalPlayback(text)) {
        return;
      }

      if (phrase.track === "others") {
        this.recordLocalPlaybackText(text);
      }

      const detectedLang = output.result.detectedLanguage ?? "auto";
      const speakerId =
        phrase.track === "me"
          ? "me"
          : this.diarizer.identifySpeaker(phrase.pcmSamples);
      const speakerGender = this.genderTracker.observe(speakerId, phrase.pcmSamples);

      const isOutgoingMe =
        phrase.track === "me" && this.settings.meetingTwoWayEnabled;
      const targetLang = isOutgoingMe
        ? this.settings.meetingPeerLanguage
        : latestSnap.outputLanguage;
      const targetScript = isOutgoingMe
        ? this.settings.meetingPeerScript
        : latestSnap.outputScript;

      // Emit caption immediately when STT completes
      const added = this.session.addSegment({
        track: phrase.track,
        speakerId,
        originalText: text,
        detectedLanguage: detectedLang,
        startedAtMs: phrase.startedAtMs,
        endedAtMs: phrase.endedAtMs,
        latencyMs: Date.now() - startedAt,
      });
      this.emit();

      if (latestSnap.mode === "transcribe") {
        return;
      }

      const interpreted = await interpretSegmentWithFallback(
        {
          text,
          detectedLanguage: detectedLang,
          targetLanguage: targetLang,
          targetScript,
          previousSegments: this.session.getRecentContext(3, added.id),
          preference: this.getLiveInterpretationPreference(),
        },
        this.deps.getTextProviders()
      );

      this.session.updateSegmentTranslation(added.id, {
        translatedText: interpreted.translatedText,
        skippedTranslation: interpreted.skippedTranslation ? true : undefined,
        errorNote: interpreted.errorNote,
        latencyMs: Date.now() - startedAt,
      });
      this.emit();

      if (
        latestSnap.mode !== "interpret-voice" ||
        interpreted.skippedTranslation ||
        !interpreted.translatedText ||
        this.session.getSnapshot().status !== "live"
      ) {
        return;
      }

      if (phrase.track === "others" && !this.voiceMuted) {
        this.recordLocalPlaybackText(interpreted.translatedText);
        this.enqueueTts("local", () =>
          this.streamOrSynthesize({
            segmentId: added.id,
            speakerId: added.speakerId,
            speakerLabel: added.speakerLabel,
            gender: speakerGender,
            text: interpreted.translatedText!,
            targetLanguage: targetLang,
            outputScript: targetScript,
            target: "local",
          })
        );
      } else if (isOutgoingMe && this.hasIsolatedOutgoingDevice()) {
        this.enqueueTts("outgoing", () =>
          this.streamOrSynthesize({
            segmentId: added.id,
            speakerId: added.speakerId,
            speakerLabel: added.speakerLabel,
            gender: speakerGender,
            text: interpreted.translatedText!,
            targetLanguage: targetLang,
            outputScript: targetScript,
            target: "outgoing",
          })
        );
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

  private async streamOrSynthesize(params: {
    segmentId: string;
    speakerId: string;
    speakerLabel: string;
    gender: VoiceGender;
    text: string;
    targetLanguage: string;
    outputScript: OutputScript;
    target: "local" | "outgoing";
  }): Promise<void> {
    const remoteSpeakers = this.session
      .getSnapshot()
      .speakers.filter((s) => s.role === "others");
    const slotIndex =
      params.target === "outgoing"
        ? 0
        : Math.max(
            0,
            remoteSpeakers.findIndex((s) => s.id === params.speakerId)
          );
    const speaker = selectSpeakerByGender(params.gender, slotIndex, "bulbul:v4-flash");
    const cloneVoiceId =
      params.target === "outgoing"
        ? this.settings.myVoiceId?.trim() || undefined
        : undefined;
    const wsClient =
      params.target === "outgoing" ? this.streamingOutgoing : this.streamingLocal;

    // 1. Primary: low-latency warm WebSocket streaming TTS (~250-450 ms TTFB)
    //    Uses persistent cloned voice_id for outgoing "me" speech when enrolled.
    if (wsClient && wsClient.supportsLanguage(params.targetLanguage)) {
      let chunkSeq = 0;
      const streamedOk = await wsClient.stream({
        text: params.text,
        targetLanguage: params.targetLanguage,
        speaker,
        ...(cloneVoiceId ? { voiceId: cloneVoiceId } : {}),
        pace: 1.05,
        onChunk: (audioBytes) => {
          if (
            this.disposed ||
            (params.target === "local" && this.voiceMuted) ||
            this.session.getSnapshot().status !== "live"
          ) {
            audioBytes.fill(0);
            return;
          }
          chunkSeq += 1;
          const isRiffWav =
            audioBytes.byteLength >= 4 &&
            audioBytes[0] === 0x52 &&
            audioBytes[1] === 0x49 &&
            audioBytes[2] === 0x46 &&
            audioBytes[3] === 0x46;
          this.deps.onPlayAudio?.({
            id: `${params.segmentId}-${params.target}-ws-${chunkSeq}`,
            segmentId: params.segmentId,
            speakerId: params.speakerId,
            speakerLabel: params.speakerLabel,
            audioBytes,
            mimeType: isRiffWav ? "audio/wav" : "audio/pcm;rate=22050",
            enqueuedAtMs: Date.now(),
            usedClonedVoice: Boolean(cloneVoiceId),
            target: params.target,
          });
        },
      });
      if (streamedOk) return;
    }

    // 2. Fallback: gender-matched REST neutral Bulbul synthesis
    const providers = this.deps.getTtsProviders?.() ?? [];
    const provider = providers.find((p) => p.supportsLanguage(params.targetLanguage));
    if (!provider) return;

    try {
      const v3Speaker = selectSpeakerByGender(params.gender, slotIndex, "bulbul:v3");
      const synthesized = await provider.synthesize({
        text: params.text,
        targetLanguage: params.targetLanguage,
        outputScript: params.outputScript,
        voiceProfile: {
          kind: "neutral",
          speakerName: speaker,
          v3FallbackSpeaker: v3Speaker,
          model: "bulbul:v4-flash",
        },
        pace: 1.05,
        timeoutMs: 6_500,
      });

      if (
        this.disposed ||
        (params.target === "local" && this.voiceMuted) ||
        this.session.getSnapshot().status !== "live"
      ) {
        synthesized.audioBytes.fill(0);
        return;
      }

      this.deps.onPlayAudio?.({
        id: `${params.segmentId}-${params.target}-rest`,
        segmentId: params.segmentId,
        speakerId: params.speakerId,
        speakerLabel: params.speakerLabel,
        audioBytes: synthesized.audioBytes,
        mimeType: synthesized.mimeType,
        enqueuedAtMs: Date.now(),
        usedClonedVoice: false,
        target: params.target,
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
    this.disposeStreamingClients();
    this.flushSegmenter(this.meSegmenter);
    this.flushSegmenter(this.othersSegmenter);
    this.session.setStatus("summarizing");
    this.deps.host.hide();
    this.emit();

    await Promise.all([
      this.meQueue,
      this.othersQueue,
      this.ttsLocalQueue,
      this.ttsOutgoingQueue,
    ]);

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

  setCloningConsent(_accepted: boolean): MeetingViewState {
    // Temporary per-meeting voice cloning removed to eliminate latency & errors.
    void _accepted;
    this.voiceStatusNote = "Using fast neutral streaming voices (cloning removed).";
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
    this.disposeStreamingClients();
    this.meSegmenter.reset();
    this.othersSegmenter.reset();
    this.diarizer.reset();
    this.genderTracker.reset();
    this.recentLocalUtterances = [];
    this.savedRecordId = undefined;
    this.collapsed = false;
    this.voiceStatusNote = undefined;
    this.catchingUpCount = 0;
    this.session.clear();
    this.deps.host.hide();
    return this.emit();
  }

  dispose(): void {
    this.disposed = true;
    this.deps.loopbackAdapter?.stop();
    this.disposeStreamingClients();
    this.meSegmenter.reset();
    this.othersSegmenter.reset();
    this.diarizer.reset();
    this.genderTracker.reset();
    this.recentLocalUtterances = [];
    this.session.clear();
    this.deps.host.hide();
  }
}
