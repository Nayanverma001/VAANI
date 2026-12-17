import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookmarkCheck,
  Check,
  Copy,
  Download,
  FileText,
  Headphones,
  Pause,
  Pencil,
  Play,
  Radio,
  Search,
  ShieldCheck,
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
import type { MeetingSessionHandle } from "../../hooks/useMeetingSession.js";
import { Button } from "../ui/button.js";
import { VaaniSelect } from "../ui/vaani-select.js";

interface MeetingViewProps {
  settings: AppSettings;
  meeting: MeetingSessionHandle;
  onUpdateSettings: (patch: Partial<AppSettings>, feedback?: string) => Promise<void>;
}

/**
 * Minimalist workspace view for Vaani Meeting Interpreter:
 * - Idle: choose mode, target language/script, privacy clarity, and review saved notes.
 * - Live: dual-track captions, speaker rename, mark important, Pause/Stop.
 * - Summary: structured Highlights, Decisions, Action Items, Open Questions, Search, and Export.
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
  const [consentPromptOpen, setConsentPromptOpen] = useState(false);

  useEffect(() => {
    if (state.status === "summarizing" || state.status === "summary") {
      setConsentPromptOpen(false);
    }
  }, [state.status]);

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
    await navigator.clipboard.writeText(md);
    setCopiedMd(true);
    window.setTimeout(() => setCopiedMd(false), 1600);
  }

  async function handleExportMarkdown() {
    const res = await window.flowApi.exportMeetingMarkdown();
    if (!res.canceled) {
      setExportStatus(
        res.error ? res.error : `Exported Markdown cleanly.`
      );
    }
  }

  async function handleExportPdf() {
    const res = await window.flowApi.exportMeetingPdf();
    if (!res.canceled) {
      setExportStatus(res.error ? res.error : `Exported PDF cleanly.`);
    }
  }

  const isRunning = state.status === "live" || state.status === "paused";
  const isSummaryView = state.status === "summary" || state.status === "summarizing" || Boolean(openedSaved);

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-normal tracking-wider">Meeting</h1>
          <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
            Live dual-track meeting transcription and clean structured notes
          </p>
        </div>

        {isRunning && (
          <div className="flex items-center gap-2">
            <span
              className="vaani-glass inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium"
              style={{ borderColor: "var(--accent-2)" }}
            >
              <span
                className="h-2 w-2 animate-pulse rounded-full"
                style={{ backgroundColor: state.status === "live" ? "#ef4444" : "var(--danger)" }}
              />
              {state.status === "live" ? "Recording / Interpreting" : "Paused"}
            </span>

            {state.mode !== "transcribe" && (
              <span
                className="font-mono-key rounded-full border px-2.5 py-1 text-[11px] uppercase"
                style={{ borderColor: "var(--border-subtle)", color: "var(--muted)" }}
              >
                -&gt; {state.outputLanguage}
                {state.outputScript === "roman" ? " (Rom)" : ""}
              </span>
            )}

            {state.avgDelayMs > 0 && (
              <span
                className="font-mono-key rounded-full border px-2.5 py-1 text-[11px]"
                style={{ borderColor: "var(--border-subtle)", color: "var(--muted)" }}
              >
                delay: {(state.avgDelayMs / 1000).toFixed(1)} s
              </span>
            )}

            {state.mode === "interpret-voice" && (
              <div
                className="vaani-glass inline-flex items-center gap-2 rounded-full border px-2.5 py-1"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <button
                  type="button"
                  aria-label={state.voiceMuted ? "Unmute voice" : "Mute voice"}
                  onClick={() => void meeting.setVoiceControls({ muted: !state.voiceMuted })}
                  className="cursor-pointer opacity-80 hover:opacity-100"
                  style={{ color: state.voiceMuted ? "var(--danger)" : "var(--text)" }}
                >
                  {state.voiceMuted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </button>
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
                  className="h-1 w-16 cursor-pointer accent-[var(--accent)]"
                />
                <span className="text-[10px]" style={{ color: "var(--muted)" }}>
                  {state.cloningConsentAccepted && state.cloningActiveCount > 0
                    ? "Interpreted voice (AI)"
                    : "Neutral voice"}
                </span>
                {state.cloningConsentAccepted ? (
                  <button
                    type="button"
                    onClick={() => void meeting.setCloningConsent(false)}
                    className="cursor-pointer rounded px-1.5 py-0.5 text-[10px] hover:bg-[var(--surface-2)]"
                    style={{ color: "var(--accent)" }}
                  >
                    Use neutral
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConsentPromptOpen(true)}
                    className="cursor-pointer rounded px-1.5 py-0.5 text-[10px] hover:bg-[var(--surface-2)]"
                    style={{ color: "var(--accent)" }}
                  >
                    AI clone...
                  </button>
                )}
              </div>
            )}

            {state.status === "live" ? (
              <Button variant="outline" size="sm" onClick={() => void meeting.pauseMeeting()}>
                <Pause className="h-3.5 w-3.5" />
                Pause
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={() => void meeting.resumeMeeting()}>
                <Play className="h-3.5 w-3.5" />
                Resume
              </Button>
            )}

            <Button
              variant="destructive"
              size="sm"
              onClick={() => void meeting.stopMeeting()}
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Stop
            </Button>
          </div>
        )}
      </div>

      {(captureWarning || captureError || state.errorMessage || state.voiceStatusNote || state.voiceDeletionStatus || exportStatus) && (
        <div
          className="vaani-glass flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs"
          style={{ borderColor: captureError || state.errorMessage ? "var(--danger)" : "var(--border-subtle)" }}
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" style={{ color: "var(--accent)" }} />
            <span>
              {captureError || state.errorMessage || state.voiceDeletionStatus || state.voiceStatusNote || captureWarning || exportStatus}
            </span>
          </span>
          {exportStatus && (
            <button
              type="button"
              onClick={() => setExportStatus("")}
              className="cursor-pointer opacity-70 hover:opacity-100"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {consentPromptOpen && (
        <div
          role="dialog"
          aria-label="Session voice cloning consent"
          className="vaani-glass space-y-3 rounded-2xl border p-4 text-xs"
          style={{
            borderColor: "var(--accent)",
            backgroundColor: "var(--surface-2)",
          }}
        >
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--accent)" }} />
            <p className="leading-relaxed">
              Dusre participants ki awaaz is meeting ke liye temporarily clone hogi, sirf aapke headphones mein sunai degi, kuch save nahi hoga. Kya unhe pata hai / unki sahmati hai?
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              autoFocus
              variant="outline"
              size="xs"
              onClick={() => {
                setConsentPromptOpen(false);
                void meeting.setCloningConsent(false);
              }}
            >
              Nahi, bina clone ke chalao
            </Button>
            <Button
              size="xs"
              onClick={() => {
                setConsentPromptOpen(false);
                if (state.status === "idle") {
                  void meeting.startMeeting("interpret-voice").then(() =>
                    meeting.setCloningConsent(true)
                  );
                } else {
                  void meeting.setCloningConsent(true);
                }
              }}
            >
              Haan, aage badho
            </Button>
          </div>
        </div>
      )}

      {/* Pre-Meeting Launcher (Idle) */}
      {state.status === "idle" && !openedSaved && (
        <>
          <section
            className="vaani-glass space-y-5 rounded-2xl border p-5"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <div className="grid gap-2.5 sm:grid-cols-3">
              {MEETING_MODE_OPTIONS.map((opt) => {
                const active = settings.meetingMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      void onUpdateSettings({ meetingMode: opt.id as MeetingMode })
                    }
                    className="vaani-btn-sheen cursor-pointer rounded-xl border p-3.5 text-left [transition:transform_150ms_ease,border-color_150ms_ease] hover:-translate-y-0.5"
                    style={{
                      backgroundColor: active ? "var(--accent-soft)" : "var(--surface-2)",
                      borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-medium">
                      <span>{opt.label}</span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed" style={{ color: "var(--muted)" }}>
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="block text-xs" style={{ color: "var(--muted)" }}>
                  Output language for notes &amp; interpretation
                </span>
                <VaaniSelect
                  ariaLabel="Meeting output language"
                  className="w-full"
                  value={settings.meetingOutputLanguage}
                  onValueChange={(val) =>
                    void onUpdateSettings({ meetingOutputLanguage: val })
                  }
                  options={[
                    { value: "follow", label: "Follow dictation language" },
                    ...SUPPORTED_LANGUAGES.map((l) => ({
                      value: l.code,
                      label: `${l.name} (${l.nativeName})`,
                    })),
                  ]}
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs" style={{ color: "var(--muted)" }}>
                  Output script
                </span>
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
              </div>
            </div>

            {settings.meetingMode === "interpret-voice" && (
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-[11px]"
                style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--surface-2)", color: "var(--muted)" }}
              >
                <span className="flex items-center gap-2">
                  <Headphones className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--accent)" }} />
                  <span>
                    Headphones recommended in voice mode. Plays locally to your device only (neutral voices by default).
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setConsentPromptOpen(true)}
                  className="cursor-pointer rounded-md border px-2 py-1 text-[10px] font-medium hover:border-[var(--accent)]"
                  style={{ borderColor: "var(--border-subtle)", color: "var(--text)" }}
                >
                  Temporary AI voice...
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
              <p className="max-w-lg text-[11px] leading-relaxed" style={{ color: "var(--muted)" }}>
                Meeting audio stays strictly in RAM (max 30 s) and is sent only to your configured cloud providers for transcription. Nothing is stored unless you click Save or Export.
              </p>
              <Button
                size="sm"
                onClick={() => void meeting.startMeeting(settings.meetingMode)}
              >
                <Radio className="h-3.5 w-3.5" />
                Start Meeting Mode
              </Button>
            </div>
          </section>

          {/* Explicitly Saved Notes Vault */}
          {savedMeetings.length > 0 && (
            <section
              className="vaani-glass space-y-3 rounded-2xl border p-5"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <h2 className="font-display text-[17px] font-normal tracking-wider">
                Saved meeting notes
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
                      className="flex-1 cursor-pointer text-left hover:text-[var(--accent)]"
                    >
                      <div className="font-medium">{rec.title}</div>
                      <div className="text-[11px]" style={{ color: "var(--muted)" }}>
                        {new Date(rec.startedAt).toLocaleString()} · {rec.segments.length}{" "}
                        {rec.segments.length === 1 ? "segment" : "segments"}
                      </div>
                    </button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Delete ${rec.title}`}
                      onClick={() => void meeting.deleteSavedNote(rec.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* Summary & Action Items Card */}
      {isSummaryView && (
        <section
          className="vaani-glass space-y-4 rounded-2xl border p-5"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">
                {openedSaved?.title ?? state.title}
              </h2>
              {state.status === "summarizing" && (
                <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
                  Summarizing highlights, decisions, and action items...
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="xs" onClick={() => void handleCopyMarkdown()}>
                {copiedMd ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedMd ? "Copied" : "Copy Markdown"}
              </Button>
              {!openedSaved && (
                <>
                  <Button variant="outline" size="xs" onClick={() => void handleExportMarkdown()}>
                    <FileText className="h-3.5 w-3.5" />
                    Export .md
                  </Button>
                  <Button variant="outline" size="xs" onClick={() => void handleExportPdf()}>
                    <Download className="h-3.5 w-3.5" />
                    Export PDF
                  </Button>
                  {!state.savedRecordId ? (
                    <Button size="xs" onClick={() => void meeting.saveNotes()}>
                      <BookmarkCheck className="h-3.5 w-3.5" />
                      Save Notes
                    </Button>
                  ) : (
                    <span className="text-[11px] font-medium" style={{ color: "var(--accent-2)" }}>
                      Saved cleanly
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
                <p className="text-sm">{activeSummary.shortSummary}</p>
              )}

              {activeSummary.highlights.length > 0 && (
                <div>
                  <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--muted)" }}>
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
                <div>
                  <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--muted)" }}>
                    Decisions
                  </div>
                  <ul className="list-disc space-y-1 pl-4">
                    {activeSummary.decisions.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeSummary.actionItems.length > 0 && (
                <div>
                  <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--muted)" }}>
                    Action items
                  </div>
                  <ul className="space-y-1.5">
                    {activeSummary.actionItems.map((item, i) => (
                      <li key={i} className="flex flex-wrap items-center gap-2">
                        <span>• {item.task}</span>
                        {item.owner && (
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px]"
                            style={{ backgroundColor: "var(--surface-2)", color: "var(--text)" }}
                          >
                            Owner: {item.owner}
                          </span>
                        )}
                        {item.due && (
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px]"
                            style={{ backgroundColor: "var(--surface-2)", color: "var(--muted)" }}
                          >
                            Due: {item.due}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {activeSummary.openQuestions.length > 0 && (
                <div>
                  <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--muted)" }}>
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

      {/* Live / Post-Meeting Transcript List */}
      {(isRunning || isSummaryView) && (
        <section
          className="vaani-glass space-y-3 rounded-2xl border p-5"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium">
              Transcript ({activeSegments.length})
            </span>

            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2"
                style={{ color: "var(--muted)" }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search transcript..."
                className="w-full rounded-lg border py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[var(--accent)]"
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
              <div className="py-6 text-center text-xs" style={{ color: "var(--muted)" }}>
                {activeSegments.length === 0
                  ? "Speak into your mic or play meeting audio to capture live segments."
                  : "No matching transcript lines."}
              </div>
            ) : (
              filteredSegments.map((seg) => {
                const color = speakerColors.get(seg.speakerId) ?? "var(--accent)";
                const isEditingThis = editingSpeakerId === seg.speakerId;
                return (
                  <div key={seg.id} className="space-y-1 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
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
                          <span className="inline-flex items-center gap-1 font-medium">
                            {seg.speakerLabel}
                            {!openedSaved && (
                              <button
                                type="button"
                                aria-label={`Rename ${seg.speakerLabel}`}
                                onClick={() => {
                                  setEditingSpeakerId(seg.speakerId);
                                  setSpeakerDraft(seg.speakerLabel);
                                }}
                                className="cursor-pointer opacity-45 hover:opacity-100"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                            )}
                          </span>
                        )}
                        <span
                          className="font-mono-key rounded px-1.5 py-0.5 text-[10px] uppercase"
                          style={{
                            backgroundColor: "var(--surface-2)",
                            color: "var(--muted)",
                          }}
                        >
                          {seg.detectedLanguage}
                        </span>
                      </div>

                      {!openedSaved && (
                        <button
                          type="button"
                          onClick={() => void meeting.toggleImportant(seg.id)}
                          className="inline-flex cursor-pointer items-center gap-1 text-[11px] opacity-70 hover:opacity-100"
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
                      <div className="space-y-0.5">
                        <p className="text-sm leading-relaxed font-medium">
                          {seg.translatedText}
                        </p>
                        <p className="text-xs" style={{ color: "var(--muted)" }}>
                          Original: {seg.originalText}
                        </p>
                      </div>
                    ) : (
                      <p className="text-sm leading-relaxed">{seg.originalText}</p>
                    )}
                    {seg.skippedTranslation && state.mode !== "transcribe" && (
                      <p className="text-[11px]" style={{ color: "var(--muted)" }}>
                        Spoken language matched output target — shown verbatim.
                      </p>
                    )}
                    {seg.errorNote && (
                      <p className="text-[11px]" style={{ color: "var(--danger)" }}>
                        {seg.errorNote}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}
    </div>
  );
}
