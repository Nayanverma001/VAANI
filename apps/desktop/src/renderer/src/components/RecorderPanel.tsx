import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  AlertCircle,
  Mic,
  Play,
  RefreshCw,
  Square,
  Trash2,
  Volume2,
} from "lucide-react";
import type { AppSettings } from "@flow/core";
import {
  SUPPORTED_HOTKEY_OPTIONS,
  type HotkeyStatus,
} from "../../../shared/ipc.js";
import {
  MicrophoneRecorder,
  listAudioInputDevices,
  type AudioInputDevice,
} from "../audio/mic-recorder.js";

interface CapturedClipPreview {
  url: string;
  durationMs: number;
  byteLength: number;
  sampleRate: number;
}

interface RecorderPanelProps {
  settings: AppSettings;
  hotkeyStatus: HotkeyStatus;
  onUpdateSettings: (patch: Partial<AppSettings>, feedback?: string) => Promise<void>;
}

const WAVEFORM_BARS = [
  0.35, 0.55, 0.78, 0.92, 0.65, 0.85, 1.0, 0.72, 0.9, 0.6,
  0.88, 0.96, 0.7, 0.84, 0.58, 0.91, 0.76, 0.62, 0.48, 0.35,
];

export function RecorderPanel({
  settings,
  hotkeyStatus,
  onUpdateSettings,
}: RecorderPanelProps) {
  const recorderRef = useRef<MicrophoneRecorder | null>(null);
  const micDeviceIdRef = useRef(settings.micDeviceId);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const startTimeRef = useRef<number>(0);

  const [devices, setDevices] = useState<AudioInputDevice[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [statusNote, setStatusNote] = useState<string>("");
  const [errorNote, setErrorNote] = useState<string>("");
  const [capturedClip, setCapturedClip] = useState<CapturedClipPreview | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    micDeviceIdRef.current = settings.micDeviceId;
  }, [settings.micDeviceId]);

  async function refreshDevices() {
    const list = await listAudioInputDevices();
    setDevices(list);
  }

  useEffect(() => {
    void refreshDevices();
  }, []);

  // Update live timer while recording
  useEffect(() => {
    if (!isRecording) return;
    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - startTimeRef.current);
    }, 80);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  // Revoke any active object URL on replace/unmount to avoid memory leaks
  useEffect(() => {
    return () => {
      if (capturedClip?.url) {
        URL.revokeObjectURL(capturedClip.url);
      }
    };
  }, [capturedClip]);

  // Dispose recorder and playback if component unmounts
  useEffect(() => {
    return () => {
      audioElRef.current?.pause();
      void recorderRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    const recorder = new MicrophoneRecorder();
    recorderRef.current = recorder;

    async function handleStart() {
      if (recorder.isRecording()) return;
      setErrorNote("");
      setStatusNote("");
      audioElRef.current?.pause();
      setIsPlaying(false);

      try {
        await window.flowApi.requestMicPermission();
        await recorder.start(micDeviceIdRef.current, (level) => {
          setAudioLevel((prev) => prev * 0.45 + level * 0.55);
        });
        startTimeRef.current = Date.now();
        setElapsedMs(0);
        setIsRecording(true);
        // Refresh mic names now that mic permission has been granted
        void refreshDevices();
      } catch (error) {
        setIsRecording(false);
        setAudioLevel(0);
        setErrorNote(
          error instanceof Error ? error.message : "Could not start microphone."
        );
        void window.flowApi.syncRecordingState(false);
      }
    }

    async function handleStop() {
      if (!recorder.isRecording()) return;
      setIsRecording(false);
      setAudioLevel(0);

      const result = await recorder.stop();
      if (!result.accepted || !result.wavBytes) {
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
      setCapturedClip({
        url,
        durationMs: result.durationMs,
        byteLength: result.wavBytes.byteLength,
        sampleRate: result.sampleRate,
      });
      setStatusNote(
        `Captured ${(result.durationMs / 1000).toFixed(1)}s clean 16 kHz mono WAV audio.`
      );
    }

    const unsubscribe = window.flowApi.onRecordingCommand((command) => {
      if (command.action === "start") {
        void handleStart();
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
    setStatusNote("");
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
          <h2 className="text-sm font-semibold">Global Hotkey & Microphone</h2>
        </div>

        <div className="flex items-center gap-2">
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
            onClick={() => void window.flowApi.toggleManualRecording()}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-white transition hover:opacity-90"
            style={{
              backgroundColor: isRecording ? "#ef4444" : "var(--accent)",
            }}
          >
            {isRecording ? (
              <>
                <Square className="h-3 w-3 fill-current" /> Stop (
                {(elapsedMs / 1000).toFixed(1)}s)
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5" /> Test Record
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
          <Volume2 className="h-4 w-4 shrink-0" style={{ color: "var(--accent)" }} />
          <span className="font-medium">
            {isRecording
              ? "Listening..."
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

      {/* Hotkey & Microphone selectors */}
      <div className="grid gap-3 sm:grid-cols-3">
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
                { value: "hold", label: "Hold to talk" },
                { value: "toggle", label: "Tap to toggle" },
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
          <span className="flex items-center justify-between text-xs font-medium" style={{ color: "var(--text-muted)" }}>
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
      </div>

      {/* Warnings / Feedback / Playback */}
      {(hotkeyStatus.error || hotkeyStatus.capsLockWarning || errorNote) && (
        <div
          className="flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
          style={{
            backgroundColor: "rgba(245, 158, 11, 0.1)",
            borderColor: "rgba(245, 158, 11, 0.3)",
          }}
        >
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
      )}

      {(statusNote || capturedClip) && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs"
          style={{
            backgroundColor: "var(--bg-subtle)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="space-y-0.5">
            {statusNote && <p className="font-medium">{statusNote}</p>}
            {capturedClip && (
              <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                WAV ready for Step 4 speech API • {(capturedClip.byteLength / 1024).toFixed(1)} KB •{" "}
                {capturedClip.sampleRate / 1000} kHz mono
              </p>
            )}
          </div>

          {capturedClip && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePlayToggle}
                className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium"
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
                    <Play className="h-3 w-3 fill-current" /> Play Clip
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
          )}
        </div>
      )}
    </section>
  );
}
