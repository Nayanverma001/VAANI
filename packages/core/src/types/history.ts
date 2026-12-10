import type { CorrectionLevel, OutputScript, WritingStyle } from "./dictation.js";

export type InsertionMethod =
  | "clipboard-paste"
  | "typed-fallback"
  | "manual-only"
  | "failed";

/**
 * Saved record of a completed dictation stored locally in SQLite.
 */
export interface DictationHistoryEntry {
  id: string;
  rawTranscript: string;
  finalText: string;
  outputLanguage: string;
  outputScript: OutputScript;
  writingStyle: WritingStyle;
  correctionLevel: CorrectionLevel;
  detectedLanguage?: string;
  speechProvider: string;
  transformProvider?: string;
  targetApp?: string;
  insertionMethod: InsertionMethod;
  sttMs: number;
  transformMs: number;
  totalMs: number;
  createdAt: string;
}

export type NewDictationHistoryEntry = Omit<DictationHistoryEntry, "id" | "createdAt">;
