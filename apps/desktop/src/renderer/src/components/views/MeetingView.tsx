import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  AlertCircle,
  ArrowLeftRight,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Headphones,
  Loader2,
  Mic,
  Pause,
  Pencil,
  Play,
  Radio,
  RefreshCw,
  Search,
  Square,
  Star,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  SAME_AS_SPOKEN_CODE,
  SUPPORTED_LANGUAGES,
  findLanguageByCode,
  type AppSettings,
  type MeetingMode,
  type OutputScript,
  type SavedMeetingRecord,
} from "@flow/core";
import { MEETING_MODE_OPTIONS } from "../../../../shared/ipc.js";
import { MicrophoneRecorder } from "../../audio/mic-recorder.js";
import { SPRING_SMOOTH } from "../../design/motion.js";
import type { MeetingSessionHandle } from "../../hooks/useMeetingSession.js";
import { SquishSwitch } from "../react-bits/SquishSwitch.js";
import { Button } from "../ui/button.js";
import { VaaniSelect } from "../ui/vaani-select.js";

interface MeetingViewProps {
  settings: AppSettings;
  meeting: MeetingSessionHandle;
  onUpdateSettings: (patch: Partial<AppSettings>, feedback?: string) => Promise<void>;
}

const SHORT_MODE_META: Record<MeetingMode, { title: string; subtitle: string }> = {
  transcribe: {
    title: "Transcribe",
    subtitle: "Live captions + summary",
  },
  "interpret-captions": {
    title: "Captions",
    subtitle: "Live bilingual subtitles",
  },
  "interpret-voice": {
    title: "Voice",
    subtitle: "Captions + live audio",
  },
};

const VIRTUAL_MIC_RE = /cable|virtual|vb-audio|voicemeeter|blackhole/i;

/**
 * Minimalist workspace view for Vaani Meeting Interpreter:
 * calm single-card setup, quiet single-row live bar, editorial transcript, and clean summary bento.
 */
export function MeetingView({
  settings,
  meeting,
  onUpdateSettings,
}: MeetingViewProps) {
  const { state, savedMeetings, captureWarning, captureError } = meeting;
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedMd, setCopiedMd] = useState(false);
  const [editingSpeakerId, setEditingSpeakerId] = useState<string | null>(null);
  const [speakerDraft, setSpeakerDraft] = useState("");
  const [exportStatus, setExportStatus] = useState("");
  const [openedSaved, setOpenedSaved] = useState<SavedMeetingRecord | null>(null);
  const [outputDevices, setOutputDevices] = useState<Array<{ deviceId: string; label: string }>>([]);

  const [autoSelectedMicNote, setAutoSelectedMicNote] = useState(false);

  // One-time voice cloning enrollment state
  const voiceRecorderRef = useRef<MicrophoneRecorder | null>(null);
  const voiceTimerRef = useRef<number | null>(null);
  const [enrollingRecording, setEnrollingRecording] = useState(false);
  const [enrollingSaving, setEnrollingSaving] = useState(false);
  const [enrollingSec, setEnrollingSec] = useState(0);
  const [enrollingLevel, setEnrollingLevel] = useState(0);
  const [enrollingMsg, setEnrollingMsg] = useState("");
  const [enrollingError, setEnrollingError] = useState("");

  const stopEnrollmentTimer = useCallback(() => {
    if (voiceTimerRef.current !== null) {
      window.clearInterval(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
  }, []);

  const handleStopAndSaveVoice = useCallback(async () => {
    stopEnrollmentTimer();
    const rec = voiceRecorderRef.current;
    voiceRecorderRef.current = null;
    setEnrollingRecording(false);
    setEnrollingLevel(0);
    if (!rec) return;

    setEnrollingSaving(true);
    setEnrollingError("");
    setEnrollingMsg("");
    try {
      const clip = await rec.stop();
      if (!clip.accepted || !clip.wavBytes || clip.durationMs < 5_000) {
        setEnrollingError("Speak naturally for about 8–12 seconds in a quiet spot and try again.");
        return;
      }
      if (typeof window.flowApi.enrollMyVoice !== "function") {
        setEnrollingError("Please restart Vaani once (quit from tray & reopen) to enable voice cloning.");
        return;
      }
      const res = await window.flowApi.enrollMyVoice(
        clip.wavBytes,
        "My Voice",
        settings.meetingPeerLanguage
      );
      if (res.ok) {
        setEnrollingMsg("Voice enrolled — outgoing translated speech will use your voice.");
      } else {
        setEnrollingError(res.error ?? "Could not enroll voice.");
      }
    } catch (error) {
      setEnrollingError(error instanceof Error ? error.message : "Could not enroll voice.");
    } finally {
      setEnrollingSaving(false);
      setEnrollingSec(0);
    }
  }, [settings.meetingPeerLanguage, stopEnrollmentTimer]);

  const handleStartVoiceEnrollment = useCallback(async () => {
    setEnrollingError("");
    setEnrollingMsg("");
    setEnrollingSec(0);
    const rec = new MicrophoneRecorder();
    voiceRecorderRef.current = rec;
    try {
      await rec.start(settings.micDeviceId || "default", (lvl) => {
        setEnrollingLevel(lvl);
      });
      setEnrollingRecording(true);
      const startedAt = Date.now();
      voiceTimerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startedAt) / 1000);
        setEnrollingSec(secs);
        if (secs >= 15) {
          void handleStopAndSaveVoice();
        }
      }, 250);
    } catch (error) {
      voiceRecorderRef.current = null;
      setEnrollingError(error instanceof Error ? error.message : "Microphone unavailable.");
    }
  }, [handleStopAndSaveVoice, settings.micDeviceId]);

  const handleRemoveVoiceClone = useCallback(async () => {
    setEnrollingError("");
    setEnrollingMsg("");
    if (typeof window.flowApi.clearMyVoice !== "function") {
      setEnrollingError("Please restart Vaani once (quit from tray & reopen) to manage voice cloning.");
      return;
    }
    await window.flowApi.clearMyVoice();
    setEnrollingMsg("Removed saved voice — using gender-matched streaming voices.");
  }, []);

  useEffect(() => {
    return () => {
      stopEnrollmentTimer();
      void voiceRecorderRef.current?.dispose();
      voiceRecorderRef.current = null;
    };
  }, [stopEnrollmentTimer]);

  const refreshOutputDevices = useCallback(async () => {
    try {
      const devices = await navigator.mediaDevices?.enumerateDevices();
      if (!devices) return;
      const outputs = devices
        .filter((d) => d.kind === "audiooutput" && d.deviceId !== "default")
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label.trim() || `Playback device ${idx + 1}`,
        }));
      setOutputDevices(outputs);

      // Auto-select virtual cable input the moment it appears on Windows
      const cableInput = outputs.find(
        (d) =>
          VIRTUAL_MIC_RE.test(d.label) &&
          !/output/i.test(d.label)
      ) ?? outputs.find((d) => VIRTUAL_MIC_RE.test(d.label));
      if (
        cableInput &&
        (!settings.meetingOutgoingDeviceId || settings.meetingOutgoingDeviceId === "none")
      ) {
        setAutoSelectedMicNote(true);
        void onUpdateSettings({ meetingOutgoingDeviceId: cableInput.deviceId });
      }
    } catch {
      // Ignore cleanly when unavailable
    }
  }, [onUpdateSettings, settings.meetingOutgoingDeviceId]);

  useEffect(() => {
    void refreshOutputDevices();
    const media = navigator.mediaDevices;
    if (!media?.addEventListener) return undefined;
    const onChange = () => void refreshOutputDevices();
    media.addEventListener("devicechange", onChange);
    return () => media.removeEventListener("devicechange", onChange);
  }, [refreshOutputDevices]);

  const detectedVirtualMic = outputDevices.find((d) => VIRTUAL_MIC_RE.test(d.label));
  const hasVirtualMic = Boolean(detectedVirtualMic);
  const localOutputId = settings.meetingOutputDeviceId || "default";
  const outgoingConflictsWithOutput = Boolean(
    settings.meetingTwoWayEnabled &&
      settings.meetingMode === "interpret-voice" &&
      settings.meetingOutgoingDeviceId &&
      settings.meetingOutgoingDeviceId !== "none" &&
      (settings.meetingOutgoingDeviceId === "default" ||
        settings.meetingOutgoingDeviceId === localOutputId)
  );

  const selectedLang = findLanguageByCode(settings.meetingOutputLanguage);
  const canUseRoman =
    settings.meetingOutputLanguage === "follow"
      ? settings.outputLanguage === SAME_AS_SPOKEN_CODE ||
        Boolean(findLanguageByCode(settings.outputLanguage)?.supportsRomanScript)
      : Boolean(selectedLang?.supportsRomanScript);

  const activeSegments = openedSaved ? openedSaved.segments : state.segments;
  const activeSummary = openedSaved ? openedSaved.summary : state.summary;
  const activeSpeakers = state.speakers;
  const speakerColors = useMemo(
    () => new Map(activeSpeakers.map((s) => [s.id, s.color])),
    [activeSpeakers]
  );

  const filteredSegments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeSegments;
    return activeSegments.filter(
      (seg) =>
        seg.originalText.toLowerCase().includes(q) ||
        (seg.translatedText?.toLowerCase().includes(q) ?? false) ||
        seg.speakerLabel.toLowerCase().includes(q)
    );
  }, [activeSegments, searchQuery]);

  async function handleCopyMarkdown() {
    const lines = activeSegments.map(
      (s) =>
        `- **${s.speakerLabel}** (${s.detectedLanguage})${s.markedImportant ? " [IMPORTANT]" : ""}: ${s.translatedText ?? s.originalText}`
    );
    const md = [
      `# ${openedSaved?.title ?? state.title}`,
      activeSummary?.shortSummary ? `\n## Summary\n${activeSummary.shortSummary}` : "",
      "\n## Transcript",
      ...lines,
    ]
      .filter(Boolean)
      .join("\n");

    let ok = await window.flowApi.copyText(md).catch(() => false);
    if (!ok) {
      ok = await navigator.clipboard
        .writeText(md)
        .then(() => true)
        .catch(() => false);
    }
    if (ok) {
      setCopiedMd(true);
      window.setTimeout(() => setCopiedMd(false), 1600);
    }
  }

  async function handleExportMarkdown() {
    const res = await window.flowApi.exportMeetingMarkdown();
    if (!res.canceled) {
      setExportStatus(res.error ? res.error : "Exported Markdown cleanly.");
    }
  }

  async function handleExportPdf() {
    const res = await window.flowApi.exportMeetingPdf();
    if (!res.canceled) {
      setExportStatus(res.error ? res.error : "Exported PDF cleanly.");
    }
  }

  const isRunning = state.status === "live" || state.status === "paused";
  const isSummaryView =
    state.status === "summary" || state.status === "summarizing" || Boolean(openedSaved);

  const alertMessage =
    captureError ||
    state.errorMessage ||
    state.voiceStatusNote ||
    captureWarning ||
    exportStatus;

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-24">
      {/* Minimal Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-normal tracking-wider">Meeting</h1>
          <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
            Low-latency dual-track captions, two-way voice, and clean notes
          </p>
        </div>

        {isRunning && (
          <div
            className="vaani-glass flex items-center gap-2 rounded-full border px-2 py-1.5"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <span className="inline-flex items-center gap-1.5 px-2 text-xs font-medium">
              <span
                className={`h-2 w-2 rounded-full ${state.status === "live" ? "animate-pulse" : ""}`}
                style={{
                  backgroundColor: state.status === "live" ? "#ef4444" : "var(--danger)",
                }}
              />
              {state.status === "live" ? "Live" : "Paused"}
            </span>

            {state.avgDelayMs > 0 && (
              <span
                className="font-mono-key rounded-full px-2 py-0.5 text-[10px]"
                style={{ backgroundColor: "var(--surface-2)", color: "var(--muted)" }}
              >
                {(state.avgDelayMs / 1000).toFixed(1)}s
              </span>
            )}

            {state.mode === "interpret-voice" && (
              <button
                type="button"
                aria-label={state.voiceMuted ? "Unmute voice" : "Mute voice"}
                onClick={() => void meeting.setVoiceControls({ muted: !state.voiceMuted })}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--surface-2)]"
                style={{ color: state.voiceMuted ? "var(--danger)" : "var(--text)" }}
              >
                {state.voiceMuted ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </button>
            )}

            {state.status === "live" ? (
              <Button variant="ghost" size="icon-xs" aria-label="Pause" onClick={() => void meeting.pauseMeeting()}>
                <Pause className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button variant="ghost" size="icon-xs" aria-label="Resume" onClick={() => void meeting.resumeMeeting()}>
                <Play className="h-3.5 w-3.5" />
              </Button>
            )}

            <Button
              variant="destructive"
              size="xs"
              className="rounded-full px-3"
              onClick={() => void meeting.stopMeeting()}
            >
              <Square className="h-3 w-3 fill-current" />
              Stop
            </Button>
          </div>
        )}
      </div>

      {/* Single subtle status line */}
      {alertMessage && (
        <div
          className="vaani-glass flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-[11px]"
          style={{
            borderColor:
              captureError || state.errorMessage ? "var(--danger)" : "var(--border-subtle)",
            color: "var(--text)",
          }}
        >
          <span className="flex items-center gap-2">
            <AlertCircle
              className="h-3.5 w-3.5 shrink-0"
              style={{ color: captureError || state.errorMessage ? "var(--danger)" : "var(--accent)" }}
            />
            <span>{alertMessage}</span>
          </span>
          {exportStatus && (
            <button
              type="button"
              onClick={() => setExportStatus("")}
              className="cursor-pointer opacity-60 hover:opacity-100"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Pre-Meeting Minimal Launcher */}
      {state.status === "idle" && !openedSaved && (
        <>
          <section
            className="vaani-glass space-y-6 rounded-3xl border p-6"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            {/* Compact segmented mode picker */}
            <div className="grid grid-cols-3 gap-2">
              {MEETING_MODE_OPTIONS.map((opt) => {
                const active = settings.meetingMode === opt.id;
                const meta = SHORT_MODE_META[opt.id];
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-active={active}
                    onClick={() =>
                      void onUpdateSettings({ meetingMode: opt.id as MeetingMode })
                    }
                    className="vaani-tile cursor-pointer rounded-2xl px-4 py-3.5 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-semibold tracking-tight">{meta.title}</span>
                      <span
                        className="h-1.5 w-1.5 rounded-full transition-opacity"
                        style={{
                          backgroundColor: "var(--accent)",
                          opacity: active ? 1 : 0,
                        }}
                      />
                    </div>
                    <div className="mt-1 text-[11px]" style={{ color: "var(--muted)" }}>
                      {meta.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Clean Language Row */}
            <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium" style={{ color: "var(--muted)" }}>
                  I understand
                </span>
                <VaaniSelect
                  ariaLabel="Meeting output language"
                  className="w-full"
                  value={settings.meetingOutputLanguage}
                  onValueChange={(val) =>
                    void onUpdateSettings({ meetingOutputLanguage: val })
                  }
                  options={[
                    { value: "follow", label: "Follow Studio language" },
                    ...SUPPORTED_LANGUAGES.map((l) => ({
                      value: l.code,
                      label: `${l.name} (${l.nativeName})`,
                    })),
                  ]}
                />
              </div>

              <div className="hidden h-9 items-center justify-center sm:flex" style={{ color: "var(--muted)" }}>
                <ArrowLeftRight className="h-3.5 w-3.5 opacity-60" />
              </div>

              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium" style={{ color: "var(--muted)" }}>
                  {settings.meetingTwoWayEnabled ? "They understand" : "Script"}
                </span>
                {settings.meetingTwoWayEnabled ? (
                  <VaaniSelect
                    ariaLabel="Other participant language"
                    className="w-full"
                    value={settings.meetingPeerLanguage}
                    onValueChange={(val) =>
                      void onUpdateSettings({ meetingPeerLanguage: val })
                    }
                    options={SUPPORTED_LANGUAGES.map((l) => ({
                      value: l.code,
                      label: `${l.name} (${l.nativeName})`,
                    }))}
                  />
                ) : (
                  <VaaniSelect
                    ariaLabel="Meeting output script"
                    className="w-full"
                    disabled={!canUseRoman || settings.meetingOutputLanguage === "follow"}
                    value={
                      settings.meetingOutputLanguage === "follow"
                        ? settings.outputScript
                        : settings.meetingOutputScript
                    }
                    onValueChange={(val) =>
                      void onUpdateSettings({ meetingOutputScript: val as OutputScript })
                    }
                    options={[
                      { value: "native", label: "Native script" },
                      { value: "roman", label: "Roman (Hinglish)" },
                    ]}
                  />
                )}
              </div>
            </div>

            {/* Clean Two-Way & Voice Options */}
            {settings.meetingMode !== "transcribe" && (
              <div className="space-y-3 border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
                <div className="flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-medium">Two-way translation (my voice → them)</div>
                    <div className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
                      Translate your microphone into their language{settings.meetingMode === "interpret-voice" ? " and send to a virtual mic" : " in captions"}.
                    </div>
                  </div>
                  <SquishSwitch
                    checked={settings.meetingTwoWayEnabled}
                    onChange={(checked) =>
                      void onUpdateSettings({ meetingTwoWayEnabled: checked })
                    }
                    ariaLabel="Toggle two-way meeting translation"
                  />
                </div>

                {settings.meetingTwoWayEnabled && settings.meetingMode === "interpret-voice" && (
                  <div className="vaani-well space-y-3 rounded-2xl p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        {hasVirtualMic ? (
                          <CheckCircle2 className="h-3.5 w-3.5" style={{ color: "var(--accent-2)" }} />
                        ) : (
                          <AlertCircle className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
                        )}
                        <span>
                          {hasVirtualMic
                            ? "Virtual mic ready"
                            : "Virtual mic setup (1-time)"}
                        </span>
                      </span>

                      <button
                        type="button"
                        onClick={() => void refreshOutputDevices()}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] opacity-70 hover:opacity-100"
                        style={{ color: "var(--muted)" }}
                      >
                        <RefreshCw className="h-3 w-3" />
                        Detect
                      </button>
                    </div>

                    {hasVirtualMic ? (
                      <div className="space-y-2">
                        <VaaniSelect
                          ariaLabel="Outgoing virtual microphone device"
                          className="w-full"
                          value={settings.meetingOutgoingDeviceId}
                          onValueChange={(val) => {
                            setAutoSelectedMicNote(false);
                            void onUpdateSettings({ meetingOutgoingDeviceId: val });
                          }}
                          options={[
                            { value: "none", label: "Off (captions only for my voice)" },
                            ...outputDevices.map((d) => ({
                              value: d.deviceId,
                              label: VIRTUAL_MIC_RE.test(d.label) ? `${d.label} (Virtual Mic)` : d.label,
                            })),
                          ]}
                        />
                        <p className="text-[11px] leading-relaxed" style={{ color: "var(--muted)" }}>
                          {autoSelectedMicNote ? "Auto-selected! " : ""}
                          Now choose <strong>CABLE Output</strong> as your Microphone inside Zoom, Meet, or Teams.
                        </p>
                        {outgoingConflictsWithOutput && (
                          <div
                            className="flex items-start gap-2 rounded-xl border px-3 py-2 text-[11px]"
                            style={{
                              borderColor: "var(--danger)",
                              backgroundColor: "var(--danger-soft)",
                              color: "var(--text)",
                            }}
                          >
                            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: "var(--danger)" }} />
                            <span>
                              Outgoing virtual mic matches your headphone/default output. Keep <strong>Headphones</strong> on Output and pick <strong>CABLE Input</strong> here so callers never hear their own voice.
                            </span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <p className="text-[11px] leading-relaxed" style={{ color: "var(--muted)" }}>
                          So the other person hears your translated voice in Zoom/Meet without needing Vaani:
                        </p>
                        <ol className="space-y-1 text-[11px]" style={{ color: "var(--text)" }}>
                          <li>1. Download &amp; install free <strong>VB-Cable</strong> (1-time Windows driver).</li>
                          <li>2. Vaani auto-detects &amp; selects <strong>CABLE Input</strong> right here.</li>
                          <li>3. Pick <strong>CABLE Output</strong> as your mic inside Zoom/Meet.</li>
                        </ol>
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <a
                            href="https://vb-audio.com/Cable/"
                            target="_blank"
                            rel="noreferrer"
                            className="vaani-btn-sheen inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium hover:border-[var(--accent)]"
                            style={{
                              backgroundColor: "var(--accent-soft)",
                              borderColor: "var(--accent)",
                              color: "var(--text)",
                            }}
                          >
                            Get Free VB-Cable
                            <ExternalLink className="h-3 w-3" />
                          </a>
                          <span className="text-[10.5px]" style={{ color: "var(--muted)" }}>
                            Listening for device automatically...
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {settings.meetingMode === "interpret-voice" && (
                  <div className="space-y-3">
                    {settings.meetingTwoWayEnabled && (
                      <div className="vaani-well space-y-2.5 rounded-2xl p-3.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="font-medium">My voice clone (1-time, ~10s)</div>
                            <div className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
                              Others hear your cloned voice when enrolled; their speech uses gender-matched voices.
                            </div>
                          </div>

                          {settings.myVoiceId ? (
                            <div className="flex items-center gap-2">
                              <span
                                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-medium"
                                style={{
                                  borderColor: "var(--accent)",
                                  backgroundColor: "var(--accent-soft)",
                                  color: "var(--text)",
                                }}
                              >
                                <CheckCircle2 className="h-3 w-3" style={{ color: "var(--accent)" }} />
                                {settings.myVoiceName || "My Voice"}
                              </span>
                              <Button
                                variant="ghost"
                                size="xs"
                                onClick={() => void handleRemoveVoiceClone()}
                              >
                                Remove
                              </Button>
                            </div>
                          ) : enrollingRecording ? (
                            <Button
                              variant="destructive"
                              size="xs"
                              className="rounded-full px-3"
                              onClick={() => void handleStopAndSaveVoice()}
                            >
                              <Square className="h-3 w-3 fill-current" />
                              Save ({enrollingSec}s)
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="xs"
                              disabled={enrollingSaving}
                              className="rounded-full px-3"
                              onClick={() => void handleStartVoiceEnrollment()}
                            >
                              {enrollingSaving ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Mic className="h-3 w-3" />
                              )}
                              {enrollingSaving ? "Saving..." : "Record 10s"}
                            </Button>
                          )}
                        </div>

                        {enrollingRecording && (
                          <div className="space-y-1">
                            <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: "var(--surface)" }}>
                              <div
                                className="h-full rounded-full transition-all duration-100"
                                style={{
                                  width: `${Math.min(100, Math.round(Math.max(8, enrollingLevel * 100)))}%`,
                                  backgroundColor: "var(--accent)",
                                }}
                              />
                            </div>
                            <p className="text-[10.5px]" style={{ color: "var(--muted)" }}>
                              Read any 2 sentences clearly at normal volume ({enrollingSec}s / 15s max)...
                            </p>
                          </div>
                        )}

                        {(enrollingError || enrollingMsg) && (
                          <p
                            className="text-[11px] leading-snug"
                            style={{ color: enrollingError ? "var(--danger)" : "var(--accent-2)" }}
                          >
                            {enrollingError || enrollingMsg}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]" style={{ color: "var(--muted)" }}>
                      <span className="inline-flex items-center gap-1.5">
                        <Headphones className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
                        Headphones recommended · Gender-matched low-latency WS voice
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-[11px]" style={{ color: "var(--muted)" }}>
                Zero audio saved unless you click Save or Export.
              </span>
              <Button
                size="sm"
                className="rounded-full px-5"
                onClick={() => void meeting.startMeeting(settings.meetingMode)}
              >
                <Radio className="h-3.5 w-3.5" />
                Start Meeting
              </Button>
            </div>
          </section>

          {/* Saved Notes Vault */}
          {savedMeetings.length > 0 && (
            <section
              className="vaani-glass space-y-2 rounded-2xl border p-5"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <h2 className="text-xs font-semibold tracking-wider uppercase" style={{ color: "var(--muted)" }}>
                Saved notes
              </h2>
              <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {savedMeetings.map((rec) => (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenedSaved(rec)}
                      className="flex-1 cursor-pointer text-left transition-colors hover:text-[var(--accent)]"
                    >
                      <div className="font-medium">{rec.title}</div>
                      <div className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
                        {new Date(rec.startedAt).toLocaleDateString()} · {rec.segments.length} lines
                      </div>
                    </button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Delete ${rec.title}`}
                      onClick={() => void meeting.deleteSavedNote(rec.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 opacity-60 hover:opacity-100" />
                    </Button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* Compact Live Voice Control Strip */}
      {isRunning && state.mode === "interpret-voice" && (
        <div
          className="vaani-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-xs"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="flex items-center gap-3">
            <input
              type="range"
              aria-label="Interpreted voice volume"
              min={0}
              max={1}
              step={0.05}
              value={state.voiceVolume}
              onChange={(e) =>
                void meeting.setVoiceControls({ volume: Number(e.target.value) })
              }
              className="h-1 w-20 cursor-pointer accent-[var(--accent)]"
            />
            <span className="text-[11px]" style={{ color: "var(--muted)" }}>
              {settings.myVoiceId
                ? "WS · My voice (me) + Gender-matched"
                : "WS · Gender-matched voices"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {state.twoWayEnabled && (
              <span
                className="font-mono-key rounded-full px-2 py-0.5 text-[10px] uppercase"
                style={{ backgroundColor: "var(--surface-2)", color: "var(--muted)" }}
              >
                You → {state.peerLanguage}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Summary & Action Items Card */}
      {isSummaryView && (
        <section
          className="vaani-glass space-y-5 rounded-3xl border p-6"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">
                {openedSaved?.title ?? state.title}
              </h2>
              {state.status === "summarizing" && (
                <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
                  Generating highlights and action items...
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button variant="outline" size="xs" onClick={() => void handleCopyMarkdown()}>
                {copiedMd ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedMd ? "Copied" : "Copy"}
              </Button>
              {!openedSaved && (
                <>
                  <Button variant="outline" size="xs" onClick={() => void handleExportMarkdown()}>
                    <FileText className="h-3.5 w-3.5" />
                    .md
                  </Button>
                  <Button variant="outline" size="xs" onClick={() => void handleExportPdf()}>
                    <Download className="h-3.5 w-3.5" />
                    PDF
                  </Button>
                  {!state.savedRecordId ? (
                    <Button size="xs" onClick={() => void meeting.saveNotes()}>
                      <BookmarkCheck className="h-3.5 w-3.5" />
                      Save
                    </Button>
                  ) : (
                    <span className="px-2 text-[11px] font-medium" style={{ color: "var(--accent-2)" }}>
                      Saved
                    </span>
                  )}
                  <Button variant="ghost" size="xs" onClick={() => void meeting.discardMeeting()}>
                    Discard
                  </Button>
                </>
              )}
              {openedSaved && (
                <Button variant="ghost" size="xs" onClick={() => setOpenedSaved(null)}>
                  Back
                </Button>
              )}
            </div>
          </div>

          {activeSummary?.failedNote && (
            <div
              className="rounded-xl border px-3.5 py-2.5 text-xs"
              style={{ borderColor: "var(--danger)", backgroundColor: "var(--danger-soft)" }}
            >
              {activeSummary.failedNote}
            </div>
          )}

          {activeSummary && !activeSummary.failedNote && (
            <div
              className="space-y-4 border-t pt-4 text-xs leading-relaxed"
              style={{
                borderColor: "var(--border-subtle)",
                fontFamily:
                  '"Instrument Sans", "Noto Sans Devanagari", "Noto Sans Tamil", sans-serif',
              }}
            >
              {activeSummary.shortSummary && (
                <p className="text-sm leading-relaxed">{activeSummary.shortSummary}</p>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                {activeSummary.highlights.length > 0 && (
                  <div className="rounded-2xl p-3.5" style={{ backgroundColor: "var(--surface-2)" }}>
                    <div className="mb-1.5 text-[10.5px] font-semibold tracking-wider uppercase" style={{ color: "var(--muted)" }}>
                      Highlights
                    </div>
                    <ul className="list-disc space-y-1 pl-4">
                      {activeSummary.highlights.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeSummary.decisions.length > 0 && (
                  <div className="rounded-2xl p-3.5" style={{ backgroundColor: "var(--surface-2)" }}>
                    <div className="mb-1.5 text-[10.5px] font-semibold tracking-wider uppercase" style={{ color: "var(--muted)" }}>
                      Decisions
                    </div>
                    <ul className="list-disc space-y-1 pl-4">
                      {activeSummary.decisions.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {activeSummary.actionItems.length > 0 && (
                <div className="rounded-2xl p-3.5" style={{ backgroundColor: "var(--surface-2)" }}>
                  <div className="mb-1.5 text-[10.5px] font-semibold tracking-wider uppercase" style={{ color: "var(--muted)" }}>
                    Action items
                  </div>
                  <ul className="space-y-1.5">
                    {activeSummary.actionItems.map((item, i) => (
                      <li key={i} className="flex flex-wrap items-center gap-2">
                        <span>• {item.task}</span>
                        {item.owner && (
                          <span className="rounded px-1.5 py-0.5 text-[10px]" style={{ backgroundColor: "var(--surface)" }}>
                            {item.owner}
                          </span>
                        )}
                        {item.due && (
                          <span className="rounded px-1.5 py-0.5 text-[10px]" style={{ backgroundColor: "var(--surface)", color: "var(--muted)" }}>
                            {item.due}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {activeSummary.openQuestions.length > 0 && (
                <div>
                  <div className="mb-1 text-[10.5px] font-semibold tracking-wider uppercase" style={{ color: "var(--muted)" }}>
                    Open questions
                  </div>
                  <ul className="list-disc space-y-1 pl-4">
                    {activeSummary.openQuestions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Editorial Live / Post-Meeting Transcript */}
      {(isRunning || isSummaryView) && (
        <section
          className="vaani-glass space-y-3 rounded-3xl border p-5"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-wider uppercase" style={{ color: "var(--muted)" }}>
              Transcript · {activeSegments.length}
            </span>

            <div className="relative w-full sm:w-56">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
                style={{ color: "var(--muted)" }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter lines..."
                className="w-full rounded-full border py-1 pr-3 pl-8 text-xs outline-none focus:border-[var(--accent)]"
                style={{
                  backgroundColor: "var(--surface-2)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text)",
                }}
              />
            </div>
          </div>

          <div
            className="divide-y"
            style={{
              borderColor: "var(--border-subtle)",
              fontFamily:
                '"Instrument Sans", "Noto Sans Devanagari", "Noto Sans Tamil", sans-serif',
            }}
          >
            {filteredSegments.length === 0 ? (
              <div className="py-10 text-center text-xs" style={{ color: "var(--muted)" }}>
                {activeSegments.length === 0
                  ? "Speak or play meeting audio — lines appear live here."
                  : "No matching transcript lines."}
              </div>
            ) : (
              filteredSegments.map((seg) => {
                const color = speakerColors.get(seg.speakerId) ?? "var(--accent)";
                const isEditingThis = editingSpeakerId === seg.speakerId;
                return (
                  <motion.div
                    key={seg.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={SPRING_SMOOTH}
                    className="group space-y-1 py-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        {isEditingThis ? (
                          <input
                            type="text"
                            autoFocus
                            value={speakerDraft}
                            onChange={(e) => setSpeakerDraft(e.target.value)}
                            onBlur={() => {
                              if (speakerDraft.trim()) {
                                void meeting.renameSpeaker(seg.speakerId, speakerDraft);
                              }
                              setEditingSpeakerId(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                if (speakerDraft.trim()) {
                                  void meeting.renameSpeaker(seg.speakerId, speakerDraft);
                                }
                                setEditingSpeakerId(null);
                              }
                            }}
                            className="rounded border px-1.5 py-0.5 text-xs outline-none"
                            style={{
                              borderColor: "var(--accent)",
                              backgroundColor: "var(--surface-2)",
                            }}
                          />
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11.5px] font-medium">
                            {seg.speakerLabel}
                            {!openedSaved && (
                              <button
                                type="button"
                                aria-label={`Rename ${seg.speakerLabel}`}
                                onClick={() => {
                                  setEditingSpeakerId(seg.speakerId);
                                  setSpeakerDraft(seg.speakerLabel);
                                }}
                                className="cursor-pointer opacity-0 transition-opacity group-hover:opacity-60 hover:!opacity-100"
                              >
                                <Pencil className="h-2.5 w-2.5" />
                              </button>
                            )}
                          </span>
                        )}
                        <span className="font-mono-key text-[10px] uppercase opacity-50">
                          {seg.detectedLanguage}
                        </span>
                      </div>

                      {!openedSaved && (
                        <button
                          type="button"
                          onClick={() => void meeting.toggleImportant(seg.id)}
                          className="cursor-pointer opacity-45 transition-opacity hover:opacity-100"
                        >
                          <Star
                            className="h-3.5 w-3.5"
                            style={{
                              color: seg.markedImportant ? "#f59e0b" : "var(--muted)",
                              fill: seg.markedImportant ? "#f59e0b" : "none",
                            }}
                          />
                        </button>
                      )}
                    </div>

                    {seg.translatedText ? (
                      <div className="space-y-0.5 pl-4">
                        <p className="text-[14px] leading-relaxed font-medium">
                          {seg.translatedText}
                        </p>
                        <p className="text-[11.5px] opacity-60">
                          {seg.originalText}
                        </p>
                      </div>
                    ) : (
                      <p className="pl-4 text-[14px] leading-relaxed">{seg.originalText}</p>
                    )}
                    {seg.errorNote && (
                      <p className="pl-4 text-[11px]" style={{ color: "var(--danger)" }}>
                        {seg.errorNote}
                      </p>
                    )}
                  </motion.div>
                );
              })
            )}
          </div>
        </section>
      )}
    </div>
  );
}
