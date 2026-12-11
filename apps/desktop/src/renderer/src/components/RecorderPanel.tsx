import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  Mic,
  Play,
  RefreshCw,
  RotateCw,
  Square,
  Trash2,
  Undo2,
  Volume2,
} from "lucide-react";
import type {
  AppSettings,
  DictationPipelineOutput,
  ProviderPreference,
  SpeechMode,
} from "@flow/core";
import {
  SUPPORTED_HOTKEY_OPTIONS,
  type HotkeyStatus,
  type InsertionOutcome,
} from "../../../shared/ipc.js";
import {
  MicrophoneRecorder,
  listAudioInputDevices,
  type AudioInputDevice,
} from "../audio/mic-recorder.js";

interface CapturedClip {
  url: string;
  wavBytes: Uint8Array;
  durationMs: number;
  byteLength: number;
  sampleRate: number;
}

interface RecorderPanelProps {
  settings: AppSettings;
  hotkeyStatus: HotkeyStatus;
  onUpdateSettings: (patch: Partial<AppSettings>, feedback?: string) => Promise<void>;
}

type SpeechModeChoice = "auto" | SpeechMode;

const WAVEFORM_BARS = [
  0.35, 0.55, 0.78, 0.92, 0.65, 0.85, 1.0, 0.72, 0.9, 0.6,
  0.88, 0.96, 0.7, 0.84, 0.58, 0.91, 0.76, 0.62, 0.48, 0.35,
];

const SPEECH_MODES: Array<{ value: SpeechModeChoice; label: string }> = [
  { value: "auto", label: "Auto (match output settings)" },
  { value: "transcribe", label: "Force: Transcribe spoken" },
  { value: "translate", label: "Force: Sarvam Translate -> EN" },
  { value: "translit", label: "Force: Sarvam Roman" },
  { value: "codemix", label: "Force: Sarvam Code-mix" },
];

const PROVIDER_ROUTES: Array<{ value: ProviderPreference; label: string }> = [
  { value: "auto", label: "Auto (Sarvam + Gemini)" },
  { value: "sarvam", label: "India-first (Sarvam -> Groq)" },
  { value: "global", label: "Global speed (Groq STT + LLM)" },
];

export function RecorderPanel({
  settings,
  hotkeyStatus,
  onUpdateSettings,
}: RecorderPanelProps) {
  const recorderRef = useRef<MicrophoneRecorder | null>(null);
  const micDeviceIdRef = useRef(settings.micDeviceId);
  const speechModeRef = useRef<SpeechModeChoice>("auto");
  const triggerSourceRef = useRef<"hotkey" | "manual">("manual");
  const autoPasteRef = useRef(settings.autoPaste);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const startTimeRef = useRef<number>(0);
  const lastLevelSentAtRef = useRef<number>(0);

  const [devices, setDevices] = useState<AudioInputDevice[]>([]);
  const [speechModeChoice, setSpeechModeChoice] = useState<SpeechModeChoice>("auto");
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [statusNote, setStatusNote] = useState<string>("");
  const [errorNote, setErrorNote] = useState<string>("");
  const [capturedClip, setCapturedClip] = useState<CapturedClip | null>(null);
  const [pipelineOutput, setPipelineOutput] = useState<DictationPipelineOutput | null>(null);
  const [lastInsertion, setLastInsertion] = useState<InsertionOutcome | null>(null);
  const [tryBoxText, setTryBoxText] = useState<string>("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    micDeviceIdRef.current = settings.micDeviceId;
  }, [settings.micDeviceId]);

  useEffect(() => {
    speechModeRef.current = speechModeChoice;
  }, [speechModeChoice]);

  useEffect(() => {
    autoPasteRef.current = settings.autoPaste;
  }, [settings.autoPaste]);

  async function refreshDevices() {
    const list = await listAudioInputDevices();
    setDevices(list);
  }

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
  }, []);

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
      audioElRef.current?.pause();
      void recorderRef.current?.dispose();
    };
  }, []);

  async function runPipeline(
    clip: CapturedClip,
    modeChoice: SpeechModeChoice,
    allowAutoInsert: boolean,
    targetAppLabel: string
  ) {
    setIsProcessing(true);
    setErrorNote("");
    setCopied(false);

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
        return;
      }

      setPipelineOutput(response.output);
      setLastInsertion(response.insertion);
      const { latency } = response.output;

      if (!response.output.finalText) {
        setStatusNote("No speech words detected in this clip.");
      } else if (response.insertion.attempted && response.insertion.ok) {
        setStatusNote(
          `Inserted via ${response.insertion.method} in ${latency.totalMs} ms (clipboard restored).`
        );
      } else if (response.insertion.attempted && !response.insertion.ok) {
        setErrorNote(
          response.insertion.error ?? "Auto-paste failed. Use Copy Final instead."
        );
      } else {
        setStatusNote(
          `Ready in ${latency.totalMs} ms (STT ${latency.sttMs} ms${
            response.output.skippedTransform
              ? ", 1-step direct"
              : `, Transform ${latency.transformMs} ms`
          }).`
        );
      }
    } catch (error) {
      setErrorNote(
        error instanceof Error
          ? error.message
          : "Processing failed. Your recording is preserved — click Retry."
      );
    } finally {
      setIsProcessing(false);
    }
  }

  useEffect(() => {
    const recorder = new MicrophoneRecorder();
    recorderRef.current = recorder;

    async function handleStart(source: "hotkey" | "manual") {
      if (recorder.isRecording()) return;
      triggerSourceRef.current = source;
      setErrorNote("");
      setStatusNote("");
      audioElRef.current?.pause();
      setIsPlaying(false);

      try {
        await window.flowApi.requestMicPermission();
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
        // Ignore silent or ultra-short clips quietly on the floating pill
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

      // Auto-insert when triggered by global hotkey outside Flow OR inside our "Try it here" box
      const activeEl = document.activeElement as HTMLElement | null;
      const inTryBox = activeEl?.dataset?.flowTryBox === "true";
      const outsideFlow = !document.hasFocus();
      const shouldAutoInsert =
        autoPasteRef.current &&
        triggerSourceRef.current === "hotkey" &&
        (outsideFlow || inTryBox);
      const targetLabel = inTryBox
        ? "Flow Try Box"
        : outsideFlow
          ? "External App"
          : "Flow Preview";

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
  }, []);

  function handlePlayToggle() {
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
  }

  function handleDiscardClip() {
    audioElRef.current?.pause();
    setIsPlaying(false);
    setCapturedClip(null);
    setPipelineOutput(null);
    setLastInsertion(null);
    setStatusNote("");
    setErrorNote("");
  }

  async function handleCopyFinal() {
    if (!pipelineOutput?.finalText) return;
    await navigator.clipboard.writeText(pipelineOutput.finalText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  async function handleUndoLast() {
    const res = await window.flowApi.undoLastDictation();
    setStatusNote(res.ok ? "Undid last dictation insertion." : (res.reason ?? "Nothing to undo."));
  }

  const hotkeyLabel =
    SUPPORTED_HOTKEY_OPTIONS.find((opt) => opt.value === hotkeyStatus.hotkey)?.label ??
    hotkeyStatus.hotkey;

  return (
    <section
      className="space-y-4 rounded-2xl border p-5"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Mic
            className="h-4 w-4"
            style={{ color: isRecording ? "#ef4444" : "var(--accent)" }}
          />
          <h2 className="text-sm font-semibold">Live Dictation & Auto-Paste</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium"
            style={{
              backgroundColor: hotkeyStatus.active
                ? "rgba(16, 185, 129, 0.14)"
                : "rgba(245, 158, 11, 0.16)",
              color: hotkeyStatus.active ? "#10b981" : "#f59e0b",
            }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor: hotkeyStatus.active ? "#10b981" : "#f59e0b",
              }}
            />
            {hotkeyStatus.active
              ? `${hotkeyStatus.mode === "hold" ? "Hold" : "Tap"} ${hotkeyStatus.hotkey} anywhere`
              : "Hotkey inactive"}
          </span>

          <button
            type="button"
            onClick={() => void window.flowApi.reportPillState("done", "Pill Ready")}
            title="Show floating pill briefly to preview its look"
            className="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition hover:opacity-85"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
            }}
          >
            Preview Pill
          </button>

          <button
            type="button"
            onClick={() => void handleUndoLast()}
            title="Undo last inserted dictation (Ctrl+Alt+Z)"
            className="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition hover:opacity-85"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <Undo2 className="h-3.5 w-3.5" /> Undo
          </button>

          <button
            type="button"
            disabled={isProcessing}
            onClick={() => void window.flowApi.toggleManualRecording()}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-50"
            style={{
              backgroundColor: isRecording ? "#ef4444" : "var(--accent)",
            }}
          >
            {isRecording ? (
              <>
                <Square className="h-3 w-3 fill-current" /> Stop (
                {(elapsedMs / 1000).toFixed(1)}s)
              </>
            ) : isProcessing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Processing...
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5" /> Test Speak
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live audio meter */}
      <div
        className="flex items-center justify-between gap-4 rounded-xl border px-4 py-3"
        style={{
          backgroundColor: "var(--bg-subtle)",
          borderColor: isRecording ? "var(--accent)" : "var(--border-subtle)",
        }}
      >
        <div className="flex items-center gap-2 text-xs">
          {isProcessing ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" style={{ color: "var(--accent)" }} />
          ) : (
            <Volume2 className="h-4 w-4 shrink-0" style={{ color: "var(--accent)" }} />
          )}
          <span className="font-medium">
            {isRecording
              ? "Listening... release key when done"
              : isProcessing
                ? "Transcribing, translating & pasting..."
                : `Ready (${hotkeyStatus.mode === "hold" ? "hold" : "tap"} ${hotkeyLabel})`}
          </span>
        </div>

        <div className="flex h-7 items-center gap-1" aria-label="Live audio level">
          {WAVEFORM_BARS.map((shape, index) => {
            const activeHeight = isRecording
              ? Math.max(0.16, Math.min(1, audioLevel * shape * 1.15))
              : 0.14;
            return (
              <motion.div
                key={index}
                animate={{
                  scaleY: activeHeight,
                  opacity: isRecording ? 0.55 + activeHeight * 0.45 : 0.3,
                }}
                transition={{ type: "spring", stiffness: 360, damping: 26 }}
                className="h-6 w-1 origin-center rounded-full"
                style={{
                  backgroundColor: isRecording ? "var(--accent)" : "var(--text-muted)",
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Try It Here live insertion sandbox */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            Try it here (click inside, hold {settings.hotkey}, speak, and release — or use any app like Notepad / Chrome / VS Code)
          </span>
          <label className="flex items-center gap-1.5 text-xs">
            <input
              type="checkbox"
              checked={settings.autoPaste}
              onChange={(e) =>
                void onUpdateSettings({ autoPaste: e.target.checked })
              }
            />
            <span>Auto-paste at cursor</span>
          </label>
        </div>
        <textarea
          data-flow-try-box="true"
          value={tryBoxText}
          onChange={(e) => setTryBoxText(e.target.value)}
          rows={2}
          placeholder="Click here and hold Right Alt to see Flow type straight at your cursor..."
          className="w-full resize-none rounded-xl border px-3.5 py-2.5 text-sm outline-none"
          style={{
            backgroundColor: "var(--bg-subtle)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-primary)",
          }}
        />
      </div>

      {/* Output Comparison Card */}
      {pipelineOutput && (
        <div
          className="space-y-3 rounded-xl border p-4"
          style={{
            backgroundColor: "var(--bg-subtle)",
            borderColor: "var(--accent)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span
                className="rounded-full px-2.5 py-0.5 font-medium"
                style={{
                  backgroundColor: "var(--accent-soft)",
                  color: "var(--accent)",
                }}
              >
                STT: {pipelineOutput.speechProviderName} ({pipelineOutput.latency.sttMs} ms)
              </span>
              <span
                className="rounded-full px-2.5 py-0.5 font-medium"
                style={{ backgroundColor: "var(--bg-surface)" }}
              >
                {pipelineOutput.skippedTransform
                  ? "Transform: 1-step direct (0 ms)"
                  : `Transform: ${pipelineOutput.transformProviderName} (${pipelineOutput.latency.transformMs} ms)`}
              </span>
              {lastInsertion && (
                <span
                  className="rounded-full border px-2 py-0.5"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  Method: {lastInsertion.method}
                </span>
              )}
              <span
                className="rounded-full border px-2 py-0.5 font-semibold"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                Total: {pipelineOutput.latency.totalMs} ms
              </span>
            </div>

            <button
              type="button"
              onClick={() => void handleCopyFinal()}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy Final
                </>
              )}
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div
              className="rounded-xl border p-3"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div
                className="mb-1 text-[10px] font-semibold uppercase tracking-wide"
                style={{ color: "var(--text-muted)" }}
              >
                Original Transcript
              </div>
              <p className="select-text text-xs leading-relaxed opacity-85">
                {pipelineOutput.rawTranscript || "(Empty transcript)"}
              </p>
            </div>

            <div
              className="rounded-xl border p-3"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--accent)",
              }}
            >
              <div
                className="mb-1 text-[10px] font-semibold uppercase tracking-wide"
                style={{ color: "var(--accent)" }}
              >
                Final Text
              </div>
              <p className="select-text text-sm font-medium leading-relaxed">
                {pipelineOutput.finalText || "(Empty output)"}
              </p>
            </div>
          </div>

          {pipelineOutput.fallbackNotices.length > 0 && (
            <div className="space-y-0.5 text-[11px] text-amber-500">
              {pipelineOutput.fallbackNotices.map((notice, idx) => (
                <p key={idx}>{notice}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Hotkey, Mode, Speech Mode, & Provider Route controls */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block space-y-1">
          <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            Global hotkey
          </span>
          <select
            value={settings.hotkey}
            onChange={(e) =>
              void onUpdateSettings(
                { hotkey: e.target.value },
                `Hotkey set to ${e.target.value}.`
              )
            }
            className="w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            {SUPPORTED_HOTKEY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-1">
          <span className="block text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            Activation mode
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { value: "hold", label: "Hold" },
                { value: "toggle", label: "Toggle" },
              ] as const
            ).map((mode) => {
              const active = settings.hotkeyMode === mode.value;
              return (
                <button
                  key={mode.value}
                  type="button"
                  onClick={() =>
                    void onUpdateSettings(
                      { hotkeyMode: mode.value },
                      `Mode set to ${mode.label}.`
                    )
                  }
                  className="rounded-xl border px-2.5 py-2 text-xs font-medium transition"
                  style={{
                    backgroundColor: active ? "var(--accent-soft)" : "var(--bg-subtle)",
                    borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                  }}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            Speech input mode
          </span>
          <select
            value={speechModeChoice}
            onChange={(e) => setSpeechModeChoice(e.target.value as SpeechModeChoice)}
            className="w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            {SPEECH_MODES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            Provider route
          </span>
          <select
            value={settings.providerPreference}
            onChange={(e) =>
              void onUpdateSettings(
                { providerPreference: e.target.value as ProviderPreference },
                "Provider route updated."
              )
            }
            className="w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            {PROVIDER_ROUTES.map((route) => (
              <option key={route.value} value={route.value}>
                {route.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Microphone selector & Last clip re-run */}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1">
          <span
            className="flex items-center justify-between text-xs font-medium"
            style={{ color: "var(--text-muted)" }}
          >
            <span>Microphone</span>
            <button
              type="button"
              onClick={() => void refreshDevices()}
              title="Refresh microphones"
              className="inline-flex items-center gap-1 hover:opacity-100"
            >
              <RefreshCw className="h-3 w-3" /> Refresh
            </button>
          </span>
          <select
            value={settings.micDeviceId}
            onChange={(e) =>
              void onUpdateSettings(
                { micDeviceId: e.target.value },
                "Microphone updated."
              )
            }
            className="w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <option value="default">System default microphone</option>
            {devices.map((mic) => (
              <option key={mic.deviceId} value={mic.deviceId}>
                {mic.label}
              </option>
            ))}
          </select>
        </label>

        {capturedClip && (
          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div>
              <p className="font-medium">
                Last clip ({(capturedClip.durationMs / 1000).toFixed(1)}s)
              </p>
              <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                Re-run after changing language/style/dictionary
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => void runPipeline(capturedClip, speechModeChoice, false, "Flow Re-run")}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium disabled:opacity-50"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <RotateCw className="h-3 w-3" /> Re-run
              </button>
              <button
                type="button"
                onClick={handlePlayToggle}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                {isPlaying ? (
                  <>
                    <Square className="h-3 w-3 fill-current" /> Stop
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3 fill-current" /> Play
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDiscardClip}
                title="Discard clip"
                className="rounded-lg border p-1 opacity-75 hover:opacity-100"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Warnings & Error with Retry */}
      {(hotkeyStatus.error || hotkeyStatus.capsLockWarning || errorNote) && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
          style={{
            backgroundColor: "rgba(245, 158, 11, 0.1)",
            borderColor: "rgba(245, 158, 11, 0.3)",
          }}
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
            <div className="space-y-0.5">
              {errorNote && <p>{errorNote}</p>}
              {hotkeyStatus.error && <p>{hotkeyStatus.error}</p>}
              {hotkeyStatus.capsLockWarning && (
                <p>
                  Caps Lock works for testing, though OS caps toggling is not suppressed yet
                  (Right Alt or F9 is recommended).
                </p>
              )}
            </div>
          </div>

          {errorNote && capturedClip && !isProcessing && (
            <button
              type="button"
              onClick={() => void runPipeline(capturedClip, speechModeChoice, false, "Flow Retry")}
              className="inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-medium text-white"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <RotateCw className="h-3 w-3" /> Retry Now
            </button>
          )}
        </div>
      )}

      {statusNote && !errorNote && (
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          {statusNote}
        </p>
      )}
    </section>
  );
}
