import type { OutputScript } from "./dictation.js";

/**
 * Operating mode for a Meeting Interpreter session.
 * - "transcribe": Live dual-track transcription + post-meeting summary (Phase 1)
 * - "interpret-captions": Live translation captions in chosen output language (Phase 2)
 * - "interpret-voice": Captions + local interpreted audio playback (Phase 3/4)
 */
export type MeetingMode = "transcribe" | "interpret-captions" | "interpret-voice";

export const VALID_MEETING_MODES: readonly MeetingMode[] = [
  "transcribe",
  "interpret-captions",
  "interpret-voice",
] as const;

export type MeetingStatus =
  | "idle"
  | "starting"
  | "live"
  | "paused"
  | "summarizing"
  | "summary"
  | "error";

export type MeetingTrackRole = "me" | "others";

export const SPEAKER_COLOR_PALETTE: readonly string[] = [
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
] as const;

export interface MeetingSpeakerProfile {
  id: string;
  label: string;
  customName?: string;
  role: MeetingTrackRole;
  color: string;
}

export interface MeetingSegment {
  id: string;
  track: MeetingTrackRole;
  speakerId: string;
  speakerLabel: string;
  originalText: string;
  translatedText?: string;
  detectedLanguage: string;
  startedAtMs: number;
  endedAtMs: number;
  latencyMs: number;
  markedImportant: boolean;
  skippedTranslation?: boolean;
  errorNote?: string;
}

export interface MeetingActionItem {
  task: string;
  owner?: string;
  due?: string;
}

export interface MeetingSummary {
  shortSummary: string;
  highlights: string[];
  decisions: string[];
  actionItems: MeetingActionItem[];
  openQuestions: string[];
  failedNote?: string;
}

export interface SavedMeetingRecord {
  id: string;
  title: string;
  mode: MeetingMode;
  outputLanguage: string;
  outputScript: OutputScript;
  startedAt: string;
  endedAt: string;
  durationMs: number;
  segments: MeetingSegment[];
  summary?: MeetingSummary;
  createdAt: string;
}
