import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  AppSettings,
  DictationHistoryEntry,
  DictationPipelineOutput,
  SpeechMode,
} from "@flow/core";
import type {
  DictationDebugTelemetry,
  HotkeyStatus,
  InsertionOutcome,
  PillStatus,
} from "../../../shared/ipc.js";
import {
  MicrophoneRecorder,
  listAudioInputDevices,
  type AudioInputDevice,
} from "../audio/mic-recorder.js";
import {
  enqueueAudioRetry,
  isQueueableFailure,
  removeQueuedItem,
  summarizeLatencyTelemetry,
  type QueuedAudioItem,
  type TelemetrySummary,
} from "../audio/retry-queue.js";

export type SpeechModeChoice = "auto" | SpeechMode;

export interface CapturedClip {
  url: string;
  wavBytes: Uint8Array;
  durationMs: number;
  byteLength: number;
  sampleRate: number;
}

export interface DictationSession {
  orbState: PillStatus;
  audioLevel: number;
  elapsedMs: number;
  isRecording: boolean;
  isProcessing: boolean;
  isOnline: boolean;
  devices: AudioInputDevice[];
  speechModeChoice: SpeechModeChoice;
  setSpeechModeChoice: (mode: SpeechModeChoice) => void;
  capturedClip: CapturedClip | null;
  pipelineOutput: DictationPipelineOutput | null;
  lastInsertion: InsertionOutcome | null;
  latestTelemetry: DictationDebugTelemetry | undefined;
  telemetrySummary: TelemetrySummary;
  queuedClips: QueuedAudioItem[];
  statusNote: string;
  errorNote: string;
  isPlaying: boolean;
  toggleRecording: () => Promise<void>;
  refreshDevices: () => Promise<void>;
  retryLastClip: () => Promise<void>;
  rerunLastClip: () => Promise<void>;
  retryAllQueued: () => Promise<void>;
  discardQueuedClips: () => void;
  togglePlayClip: () => void;
  discardClip: () => void;
  undoLast: () => Promise<void>;
  clearNotes: () => void;
}

/**
 * Manages global dictation recording, audio metering, hotkey coordination,
 * retry queue, and orb state at the root of the desktop window so switching tabs never drops mic input.
 */
export function useDictationSession(
  settings: AppSettings,
  _hotkeyStatus: HotkeyStatus,
  historyEntries: DictationHistoryEntry[]
): DictationSession {
  const recorderRef = useRef<MicrophoneRecorder | null>(null);
  const micDeviceIdRef = useRef(settings.micDeviceId);
  const speechModeRef = useRef<SpeechModeChoice>("auto");
  const triggerSourceRef = useRef<"hotkey" | "manual">("manual");
  const autoPasteRef = useRef(settings.autoPaste);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const startTimeRef = useRef<number>(0);
  const lastLevelSentAtRef = useRef<number>(0);
  const settleTimerRef = useRef<number | null>(null);

  const [devices, setDevices] = useState<AudioInputDevice[]>([]);
  const [speechModeChoice, setSpeechModeChoice] = useState<SpeechModeChoice>("auto");
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [orbState, setOrbState] = useState<PillStatus>("idle");
  const [audioLevel, setAudioLevel] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [statusNote, setStatusNote] = useState<string>("");
  const [errorNote, setErrorNote] = useState<string>("");
  const [capturedClip, setCapturedClip] = useState<CapturedClip | null>(null);
  const [pipelineOutput, setPipelineOutput] = useState<DictationPipelineOutput | null>(null);
  const [lastInsertion, setLastInsertion] = useState<InsertionOutcome | null>(null);
  const [latestTelemetry, setLatestTelemetry] = useState<DictationDebugTelemetry | undefined>(
    undefined
  );
  const [queuedClips, setQueuedClips] = useState<QueuedAudioItem[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [isPlaying, setIsPlaying] = useState(false);

  const queuedClipsRef = useRef<QueuedAudioItem[]>([]);
  useEffect(() => {
    queuedClipsRef.current = queuedClips;
  }, [queuedClips]);

  useEffect(() => {
    micDeviceIdRef.current = settings.micDeviceId;
  }, [settings.micDeviceId]);

  useEffect(() => {
    speechModeRef.current = speechModeChoice;
  }, [speechModeChoice]);

  useEffect(() => {
    autoPasteRef.current = settings.autoPaste;
  }, [settings.autoPaste]);

  const scheduleOrbSettle = useCallback((delayMs: number) => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
    }
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;
      setOrbState((prev) => (prev === "done" || prev === "error" ? "idle" : prev));
    }, delayMs);
  }, []);

  const refreshDevices = useCallback(async () => {
    const list = await listAudioInputDevices();
    setDevices(list);
  }, []);

  useEffect(() => {
    void refreshDevices();
    const unsubUndo = window.flowApi.onUndoNotice((undoRes) => {
      if (undoRes.ok) {
        setStatusNote("Undid last dictation insertion.");
      } else if (undoRes.reason) {
        setStatusNote(undoRes.reason);
      }
    });
    return () => unsubUndo();
  }, [refreshDevices]);

  useEffect(() => {
    if (!isRecording) return;
    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - startTimeRef.current);
    }, 80);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      if (capturedClip?.url) {
        URL.revokeObjectURL(capturedClip.url);
      }
    };
  }, [capturedClip]);

  useEffect(() => {
    return () => {
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
      }
      audioElRef.current?.pause();
      void recorderRef.current?.dispose();
    };
  }, []);

  const runPipeline = useCallback(
    async (
      clip: Pick<CapturedClip, "wavBytes" | "durationMs">,
      modeChoice: SpeechModeChoice,
      allowAutoInsert: boolean,
      targetAppLabel: string,
      retryQueueId?: string
    ): Promise<boolean> => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const offlineMsg =
          "You appear offline — audio kept safely in the retry queue and will run when back online.";
        setErrorNote(offlineMsg);
        setOrbState("error");
        scheduleOrbSettle(2600);
        void window.flowApi.reportPillState("error", "Offline — clip queued");
        if (!retryQueueId) {
          setQueuedClips((prev) =>
            enqueueAudioRetry(prev, {
              wavBytes: clip.wavBytes,
              durationMs: clip.durationMs,
              modeChoice,
              allowAutoInsert,
              targetAppLabel,
              reason: "Offline",
            })
          );
        }
        return false;
      }

      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }

      setIsProcessing(true);
      setOrbState("processing");
      setErrorNote("");

      const slowTimer = window.setTimeout(() => {
        setStatusNote("Still working on a longer clip or slower connection...");
      }, 4000);

      try {
        const response = await window.flowApi.dictateAudio({
          wavBytes: clip.wavBytes,
          durationMs: clip.durationMs,
          speechModeOverride: modeChoice === "auto" ? undefined : modeChoice,
          autoInsert: allowAutoInsert,
          targetAppLabel,
        });

        if (!response.ok) {
          setErrorNote(response.errorMessage);
          setOrbState("error");
          scheduleOrbSettle(2800);
          const onlineNow = typeof navigator === "undefined" || navigator.onLine;
          if (!retryQueueId && isQueueableFailure(response.code, onlineNow)) {
            setQueuedClips((prev) =>
              enqueueAudioRetry(prev, {
                wavBytes: clip.wavBytes,
                durationMs: clip.durationMs,
                modeChoice,
                allowAutoInsert,
                targetAppLabel,
                reason: response.errorMessage,
              })
            );
          }
          return false;
        }

        if (retryQueueId) {
          setQueuedClips((prev) => removeQueuedItem(prev, retryQueueId));
        }

        setPipelineOutput(response.output);
        setLastInsertion(response.insertion);
        setLatestTelemetry(response.telemetry);
        const { latency } = response.output;

        if (!response.output.finalText) {
          setOrbState("idle");
          setStatusNote("No spoken words detected in that clip.");
        } else if (response.insertion.attempted && response.insertion.ok) {
          setOrbState("done");
          scheduleOrbSettle(1500);
          setStatusNote(
            `Inserted via ${response.insertion.method} in ${response.telemetry.endToEndMs} ms.`
          );
        } else if (response.insertion.attempted && !response.insertion.ok) {
          setOrbState("error");
          scheduleOrbSettle(2800);
          setErrorNote(
            response.insertion.error ?? "Auto-paste failed. Use Copy instead."
          );
        } else {
          setOrbState("done");
          scheduleOrbSettle(1500);
          setStatusNote(`Ready in ${latency.totalMs} ms.`);
        }
        return true;
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Processing failed. Your recording is preserved — click Retry.";
        setErrorNote(message);
        setOrbState("error");
        scheduleOrbSettle(2800);
        if (!retryQueueId) {
          setQueuedClips((prev) =>
            enqueueAudioRetry(prev, {
              wavBytes: clip.wavBytes,
              durationMs: clip.durationMs,
              modeChoice,
              allowAutoInsert,
              targetAppLabel,
              reason: message,
            })
          );
        }
        return false;
      } finally {
        window.clearTimeout(slowTimer);
        setIsProcessing(false);
      }
    },
    [scheduleOrbSettle]
  );

  const retryAllQueued = useCallback(async () => {
    const snapshot = [...queuedClipsRef.current];
    if (snapshot.length === 0) return;

    for (const item of snapshot) {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        break;
      }
      const ok = await runPipeline(
        { wavBytes: item.wavBytes, durationMs: item.durationMs },
        item.modeChoice,
        false,
        `${item.targetAppLabel} (Retry)`,
        item.id
      );
      if (!ok) break;
    }
  }, [runPipeline]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (queuedClipsRef.current.length > 0) {
        setStatusNote("Back online — retrying queued audio...");
        void retryAllQueued();
      }
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [retryAllQueued]);

  useEffect(() => {
    const recorder = new MicrophoneRecorder();
    recorderRef.current = recorder;

    async function handleStart(source: "hotkey" | "manual") {
      if (recorder.isRecording()) return;
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
      triggerSourceRef.current = source;
      setErrorNote("");
      setStatusNote("");
      audioElRef.current?.pause();
      setIsPlaying(false);

      try {
        await window.flowApi.requestMicPermission();
        setOrbState("listening");
        await window.flowApi.reportPillState("listening");
        await recorder.start(micDeviceIdRef.current, (level) => {
          setAudioLevel((prev) => prev * 0.45 + level * 0.55);
          const now = Date.now();
          if (now - lastLevelSentAtRef.current >= 32) {
            lastLevelSentAtRef.current = now;
            window.flowApi.sendAudioLevel(level);
          }
        });
        startTimeRef.current = Date.now();
        setElapsedMs(0);
        setIsRecording(true);
        void refreshDevices();
      } catch (error) {
        setIsRecording(false);
        setAudioLevel(0);
        setOrbState("error");
        scheduleOrbSettle(2600);
        const message =
          error instanceof Error ? error.message : "Could not start microphone.";
        setErrorNote(message);
        void window.flowApi.reportPillState("error", message);
        void window.flowApi.syncRecordingState(false);
      }
    }

    async function handleStop() {
      if (!recorder.isRecording()) return;
      setIsRecording(false);
      setAudioLevel(0);

      const result = await recorder.stop();
      if (!result.accepted || !result.wavBytes) {
        setOrbState("idle");
        void window.flowApi.reportPillState("idle");
        setStatusNote(
          result.reason === "silent"
            ? "Ignored: silence only (no speech detected)."
            : `Ignored: recording too short (${result.durationMs}ms).`
        );
        return;
      }

      const wavBlob = new Blob([new Uint8Array(result.wavBytes)], {
        type: "audio/wav",
      });
      const url = URL.createObjectURL(wavBlob);
      const nextClip: CapturedClip = {
        url,
        wavBytes: result.wavBytes,
        durationMs: result.durationMs,
        byteLength: result.wavBytes.byteLength,
        sampleRate: result.sampleRate,
      };

      const activeEl = document.activeElement as HTMLElement | null;
      const inTryBox = activeEl?.dataset?.flowTryBox === "true";
      const outsideFlow = !document.hasFocus();
      const shouldAutoInsert =
        autoPasteRef.current &&
        triggerSourceRef.current === "hotkey" &&
        (outsideFlow || inTryBox);
      const targetLabel = inTryBox
        ? "Try Box"
        : outsideFlow
          ? "External App"
          : "Home Preview";

      setCapturedClip(nextClip);
      setStatusNote("Transcribing & formatting...");
      await runPipeline(nextClip, speechModeRef.current, shouldAutoInsert, targetLabel);
    }

    const unsubscribe = window.flowApi.onRecordingCommand((command) => {
      if (command.action === "start") {
        void handleStart(command.source);
      } else {
        void handleStop();
      }
    });

    return () => {
      unsubscribe();
      void recorder.dispose();
    };
  }, [refreshDevices, runPipeline, scheduleOrbSettle]);

  const toggleRecording = useCallback(async () => {
    await window.flowApi.toggleManualRecording();
  }, []);

  const togglePlayClip = useCallback(() => {
    if (!capturedClip) return;
    if (isPlaying && audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
      setIsPlaying(false);
      return;
    }

    const audio = new Audio(capturedClip.url);
    audioElRef.current = audio;
    audio.onended = () => setIsPlaying(false);
    audio.onerror = () => {
      setIsPlaying(false);
      setErrorNote("Could not play back recorded audio.");
    };
    setIsPlaying(true);
    void audio.play();
  }, [capturedClip, isPlaying]);

  const discardClip = useCallback(() => {
    audioElRef.current?.pause();
    setIsPlaying(false);
    setCapturedClip(null);
    setPipelineOutput(null);
    setLastInsertion(null);
    setStatusNote("");
    setErrorNote("");
  }, []);

  const retryLastClip = useCallback(async () => {
    if (!capturedClip || isProcessing) return;
    await runPipeline(capturedClip, speechModeChoice, false, "Retry");
  }, [capturedClip, isProcessing, runPipeline, speechModeChoice]);

  const rerunLastClip = useCallback(async () => {
    if (!capturedClip || isProcessing) return;
    await runPipeline(capturedClip, speechModeChoice, false, "Re-run");
  }, [capturedClip, isProcessing, runPipeline, speechModeChoice]);

  const undoLast = useCallback(async () => {
    const res = await window.flowApi.undoLastDictation();
    setStatusNote(res.ok ? "Undid last dictation insertion." : (res.reason ?? "Nothing to undo."));
  }, []);

  const telemetrySummary = useMemo(
    () => summarizeLatencyTelemetry(historyEntries, latestTelemetry),
    [historyEntries, latestTelemetry]
  );

  return {
    orbState,
    audioLevel,
    elapsedMs,
    isRecording,
    isProcessing,
    isOnline,
    devices,
    speechModeChoice,
    setSpeechModeChoice,
    capturedClip,
    pipelineOutput,
    lastInsertion,
    latestTelemetry,
    telemetrySummary,
    queuedClips,
    statusNote,
    errorNote,
    isPlaying,
    toggleRecording,
    refreshDevices,
    retryLastClip,
    rerunLastClip,
    retryAllQueued,
    discardQueuedClips: () => setQueuedClips([]),
    togglePlayClip,
    discardClip,
    undoLast,
    clearNotes: () => {
      setStatusNote("");
      setErrorNote("");
    },
  };
}
