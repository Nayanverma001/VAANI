import { findLanguageByCode, SAME_AS_SPOKEN_CODE } from "../languages/supported.js";
import type { OutputScript } from "../types/dictation.js";
import {
  SPEAKER_COLOR_PALETTE,
  type MeetingMode,
  type MeetingSegment,
  type MeetingSpeakerProfile,
  type MeetingStatus,
  type MeetingSummary,
  type MeetingTrackRole,
  type SavedMeetingRecord,
} from "../types/meeting.js";
import type { AppSettings } from "../types/settings.js";

export function resolveEffectiveMeetingOutput(
  settings: Pick<
    AppSettings,
    "outputLanguage" | "outputScript" | "meetingOutputLanguage" | "meetingOutputScript"
  >
): { outputLanguage: string; outputScript: OutputScript } {
  const rawLang = settings.meetingOutputLanguage;
  if (!rawLang || rawLang === "follow") {
    const lang =
      settings.outputLanguage === SAME_AS_SPOKEN_CODE
        ? "en"
        : settings.outputLanguage;
    const info = findLanguageByCode(lang);
    const script: OutputScript =
      info && !info.supportsRomanScript ? "native" : settings.outputScript;
    return { outputLanguage: lang, outputScript: script };
  }

  const normalized = rawLang.trim().toLowerCase();
  const info = findLanguageByCode(normalized);
  const script: OutputScript =
    info && !info.supportsRomanScript ? "native" : settings.meetingOutputScript;
  return { outputLanguage: normalized, outputScript: script };
}

function mergeWithBoundaryDedup(left: string, right: string): string {
  const aWords = left.trim().split(/\s+/);
  const bWords = right.trim().split(/\s+/);
  const maxOverlap = Math.min(3, aWords.length, bWords.length);
  for (let len = maxOverlap; len >= 1; len--) {
    const aTail = aWords
      .slice(-len)
      .map((w) => w.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, ""))
      .join(" ");
    const bHead = bWords
      .slice(0, len)
      .map((w) => w.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, ""))
      .join(" ");
    if (aTail && aTail === bHead) {
      return [...aWords, ...bWords.slice(len)].join(" ");
    }
  }
  return `${left.trim()} ${right.trim()}`.trim();
}

function formatOffsetTimestamp(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export interface MeetingSessionSnapshot {
  sessionId: string;
  title: string;
  status: MeetingStatus;
  mode: MeetingMode;
  outputLanguage: string;
  outputScript: OutputScript;
  startedAtMs?: number;
  endedAtMs?: number;
  speakers: MeetingSpeakerProfile[];
  segments: MeetingSegment[];
  summary?: MeetingSummary;
  avgDelayMs: number;
  errorMessage?: string;
}

/**
 * Pure in-memory meeting transcript & speaker registry for a single session.
 * Nothing is written to disk unless the user explicitly chooses Save or Export.
 */
export class MeetingSessionModel {
  private sessionSeq = 0;
  private segmentSeq = 0;
  private sessionId = "meeting-0";
  private title = "Untitled Meeting";
  private status: MeetingStatus = "idle";
  private mode: MeetingMode = "transcribe";
  private outputLanguage = "en";
  private outputScript: OutputScript = "native";
  private startedAtMs: number | undefined;
  private endedAtMs: number | undefined;
  private speakers = new Map<string, MeetingSpeakerProfile>();
  private segments: MeetingSegment[] = [];
  private summary: MeetingSummary | undefined;
  private errorMessage: string | undefined;

  startNewSession(params: {
    mode: MeetingMode;
    outputLanguage: string;
    outputScript: OutputScript;
    title?: string;
    nowMs?: number;
  }): void {
    const now = params.nowMs ?? Date.now();
    this.sessionSeq += 1;
    this.segmentSeq = 0;
    this.sessionId = `meeting-${this.sessionSeq}-${now}`;
    this.title =
      params.title?.trim() ||
      `Meeting ${new Date(now).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
    this.status = "live";
    this.mode = params.mode;
    this.outputLanguage = params.outputLanguage;
    this.outputScript = params.outputScript;
    this.startedAtMs = now;
    this.endedAtMs = undefined;
    this.segments = [];
    this.summary = undefined;
    this.errorMessage = undefined;
    this.speakers.clear();

    this.speakers.set("me", {
      id: "me",
      label: "Me",
      role: "me",
      color: SPEAKER_COLOR_PALETTE[0]!,
    });
    this.speakers.set("others-1", {
      id: "others-1",
      label: "Speaker 1",
      role: "others",
      color: SPEAKER_COLOR_PALETTE[1]!,
    });
  }

  setStatus(status: MeetingStatus, errorMessage?: string): void {
    this.status = status;
    this.errorMessage = errorMessage;
    if ((status === "summarizing" || status === "summary" || status === "idle") && !this.endedAtMs) {
      this.endedAtMs = Date.now();
    }
  }

  setOutputTarget(outputLanguage: string, outputScript: OutputScript): void {
    this.outputLanguage = outputLanguage;
    this.outputScript = outputScript;
  }

  ensureSpeaker(speakerId: string, role: MeetingTrackRole): MeetingSpeakerProfile {
    const existing = this.speakers.get(speakerId);
    if (existing) return existing;

    const othersCount = [...this.speakers.values()].filter(
      (s) => s.role === "others"
    ).length;
    const label = role === "me" ? "Me" : `Speaker ${othersCount + 1}`;
    const color =
      SPEAKER_COLOR_PALETTE[this.speakers.size % SPEAKER_COLOR_PALETTE.length]!;
    const created: MeetingSpeakerProfile = { id: speakerId, label, role, color };
    this.speakers.set(speakerId, created);
    return created;
  }

  addSegment(params: {
    track: MeetingTrackRole;
    speakerId?: string;
    originalText: string;
    translatedText?: string;
    detectedLanguage: string;
    startedAtMs: number;
    endedAtMs: number;
    latencyMs: number;
    skippedTranslation?: boolean;
    errorNote?: string;
  }): MeetingSegment {
    const resolvedId = params.speakerId ?? (params.track === "me" ? "me" : "others-1");
    const speaker = this.ensureSpeaker(resolvedId, params.track);

    const segment: MeetingSegment = {
      id: `${this.sessionId}-seg-${++this.segmentSeq}`,
      track: params.track,
      speakerId: speaker.id,
      speakerLabel: speaker.customName ?? speaker.label,
      originalText: params.originalText.trim(),
      ...(params.translatedText?.trim()
        ? { translatedText: params.translatedText.trim() }
        : {}),
      detectedLanguage: params.detectedLanguage.trim().toLowerCase() || "unknown",
      startedAtMs: params.startedAtMs,
      endedAtMs: params.endedAtMs,
      latencyMs: Math.max(0, Math.round(params.latencyMs)),
      markedImportant: false,
      ...(params.skippedTranslation ? { skippedTranslation: true } : {}),
      ...(params.errorNote ? { errorNote: params.errorNote } : {}),
    };

    this.segments.push(segment);
    // Keep strictly chronological across parallel Me/Others STT queues
    this.segments.sort((a, b) => a.startedAtMs - b.startedAtMs);
    return segment;
  }

  updateSegmentTranslation(
    segmentId: string,
    patch: {
      translatedText?: string;
      skippedTranslation?: boolean;
      errorNote?: string;
      latencyMs?: number;
    }
  ): MeetingSegment | undefined {
    const target = this.segments.find((s) => s.id === segmentId);
    if (!target) return undefined;
    if (patch.translatedText?.trim()) {
      target.translatedText = patch.translatedText.trim();
    }
    if (patch.skippedTranslation !== undefined) {
      target.skippedTranslation = patch.skippedTranslation;
    }
    if (patch.errorNote !== undefined) {
      target.errorNote = patch.errorNote;
    }
    if (patch.latencyMs !== undefined) {
      target.latencyMs = Math.max(0, Math.round(patch.latencyMs));
    }
    return target;
  }

  toggleMarkImportant(segmentId?: string): MeetingSegment | undefined {
    const target = segmentId
      ? this.segments.find((s) => s.id === segmentId)
      : this.segments[this.segments.length - 1];
    if (!target) return undefined;
    target.markedImportant = !target.markedImportant;
    return target;
  }

  renameSpeaker(speakerId: string, newName: string): boolean {
    const trimmed = newName.trim();
    const profile = this.speakers.get(speakerId);
    if (!profile || !trimmed) return false;
    profile.customName = trimmed;
    for (const seg of this.segments) {
      if (seg.speakerId === speakerId) {
        seg.speakerLabel = trimmed;
      }
    }
    return true;
  }

  setSummary(summary: MeetingSummary): void {
    this.summary = summary;
  }

  getRecentContext(
    limit = 3,
    excludeSegmentId?: string
  ): Array<{ speakerLabel: string; text: string }> {
    return this.segments
      .filter((seg) => seg.id !== excludeSegmentId)
      .slice(-Math.max(1, limit))
      .map((seg) => ({
        speakerLabel: seg.speakerLabel,
        text: seg.translatedText ?? seg.originalText,
      }));
  }

  getSummaryInputs(): Array<{
    speakerLabel: string;
    text: string;
    markedImportant: boolean;
    offsetLabel: string;
  }> {
    const ordered = [...this.segments].sort((a, b) => a.startedAtMs - b.startedAtMs);
    const merged: Array<{
      speakerId: string;
      speakerLabel: string;
      text: string;
      markedImportant: boolean;
      offsetLabel: string;
      endedAtMs: number;
    }> = [];

    for (const seg of ordered) {
      const piece = (seg.translatedText ?? seg.originalText).trim();
      if (!piece) continue;
      const prev = merged[merged.length - 1];
      if (prev && prev.speakerId === seg.speakerId && seg.startedAtMs - prev.endedAtMs <= 4_500) {
        prev.text = mergeWithBoundaryDedup(prev.text, piece);
        prev.markedImportant = prev.markedImportant || seg.markedImportant;
        prev.endedAtMs = Math.max(prev.endedAtMs, seg.endedAtMs);
      } else {
        merged.push({
          speakerId: seg.speakerId,
          speakerLabel: seg.speakerLabel,
          text: piece,
          markedImportant: seg.markedImportant,
          offsetLabel: formatOffsetTimestamp(seg.startedAtMs),
          endedAtMs: seg.endedAtMs,
        });
      }
    }

    return merged.map(({ speakerLabel, text, markedImportant, offsetLabel }) => ({
      speakerLabel,
      text,
      markedImportant,
      offsetLabel,
    }));
  }

  toSavedRecord(): SavedMeetingRecord | undefined {
    if (!this.startedAtMs || this.segments.length === 0) return undefined;
    const end = this.endedAtMs ?? Date.now();
    return {
      id: this.sessionId,
      title: this.title,
      mode: this.mode,
      outputLanguage: this.outputLanguage,
      outputScript: this.outputScript,
      startedAt: new Date(this.startedAtMs).toISOString(),
      endedAt: new Date(end).toISOString(),
      durationMs: Math.max(0, end - this.startedAtMs),
      segments: this.segments.map((s) => ({ ...s })),
      ...(this.summary ? { summary: this.summary } : {}),
      createdAt: new Date().toISOString(),
    };
  }

  getSnapshot(): MeetingSessionSnapshot {
    const recent = this.segments.slice(-8);
    const avgDelayMs =
      recent.length > 0
        ? Math.round(recent.reduce((sum, s) => sum + s.latencyMs, 0) / recent.length)
        : 0;

    return {
      sessionId: this.sessionId,
      title: this.title,
      status: this.status,
      mode: this.mode,
      outputLanguage: this.outputLanguage,
      outputScript: this.outputScript,
      startedAtMs: this.startedAtMs,
      endedAtMs: this.endedAtMs,
      speakers: [...this.speakers.values()].map((s) => ({ ...s })),
      segments: this.segments.map((s) => ({ ...s })),
      summary: this.summary,
      avgDelayMs,
      errorMessage: this.errorMessage,
    };
  }

  exportMarkdown(): string {
    const lines: string[] = [];
    lines.push(`# ${this.title}`);
    lines.push("");

    if (this.summary) {
      if (this.summary.shortSummary) {
        lines.push(`## Summary`);
        lines.push(this.summary.shortSummary);
        lines.push("");
      }
      if (this.summary.highlights.length > 0) {
        lines.push("## Highlights");
        for (const h of this.summary.highlights) lines.push(`- ${h}`);
        lines.push("");
      }
      if (this.summary.decisions.length > 0) {
        lines.push("## Decisions");
        for (const d of this.summary.decisions) lines.push(`- ${d}`);
        lines.push("");
      }
      if (this.summary.actionItems.length > 0) {
        lines.push("## Action Items");
        for (const a of this.summary.actionItems) {
          const extras = [
            a.owner ? `Owner: ${a.owner}` : "",
            a.due ? `Due: ${a.due}` : "",
          ]
            .filter(Boolean)
            .join(", ");
          lines.push(`- [ ] ${a.task}${extras ? ` (${extras})` : ""}`);
        }
        lines.push("");
      }
      if (this.summary.openQuestions.length > 0) {
        lines.push("## Open Questions");
        for (const q of this.summary.openQuestions) lines.push(`- ${q}`);
        lines.push("");
      }
    }

    lines.push("## Transcript");
    for (const seg of this.segments) {
      const ts = formatOffsetTimestamp(seg.startedAtMs);
      const star = seg.markedImportant ? " [IMPORTANT]" : "";
      lines.push(`- **${seg.speakerLabel}** (\`${ts}\`, \`${seg.detectedLanguage}\`)${star}: ${seg.originalText}`);
      if (seg.translatedText && seg.translatedText !== seg.originalText) {
        lines.push(`  - *Interpreted:* ${seg.translatedText}`);
      }
    }

    return lines.join("\n");
  }

  clear(): void {
    this.status = "idle";
    this.startedAtMs = undefined;
    this.endedAtMs = undefined;
    this.segments = [];
    this.summary = undefined;
    this.errorMessage = undefined;
    this.speakers.clear();
  }
}
