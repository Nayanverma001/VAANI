import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  DEFAULT_APP_SETTINGS,
  normalizeSettings,
  type ApiKeyProvider,
  type AppSettings,
  type AppStyleRule,
  type CustomStyle,
  type DictationHistoryEntry,
  type DictionaryEntry,
  type InsertionMethod,
  type MeetingSegment,
  type MeetingSummary,
  type NewAppStyleRule,
  type NewCustomStyle,
  type NewDictationHistoryEntry,
  type NewDictionaryEntry,
  type SavedMeetingRecord,
  type SettingsStore,
} from "@flow/core";

/**
 * Local SQLite storage for settings, OS-encrypted secrets, and personal dictionary.
 * Later steps will add dictation history tables here as well.
 */
export class FlowDatabase implements SettingsStore {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") {
      mkdirSync(path.dirname(dbPath), { recursive: true });
    }

    this.db = new DatabaseSync(dbPath);

    if (dbPath !== ":memory:") {
      this.db.exec("PRAGMA journal_mode = WAL;");
    }

    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS secrets (
        provider TEXT PRIMARY KEY,
        encrypted_value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS dictionary (
        id TEXT PRIMARY KEY,
        term TEXT NOT NULL COLLATE NOCASE UNIQUE,
        spoken_variants_json TEXT NOT NULL,
        auto_learned INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS history (
        id TEXT PRIMARY KEY,
        raw_transcript TEXT NOT NULL,
        final_text TEXT NOT NULL,
        output_language TEXT NOT NULL,
        output_script TEXT NOT NULL,
        writing_style TEXT NOT NULL,
        correction_level TEXT NOT NULL,
        detected_language TEXT,
        speech_provider TEXT NOT NULL,
        transform_provider TEXT,
        target_app TEXT,
        insertion_method TEXT NOT NULL,
        stt_ms INTEGER NOT NULL,
        transform_ms INTEGER NOT NULL,
        total_ms INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS custom_styles (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL COLLATE NOCASE UNIQUE,
        base_style TEXT NOT NULL,
        instructions TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS app_rules (
        id TEXT PRIMARY KEY,
        app_pattern TEXT NOT NULL COLLATE NOCASE UNIQUE,
        label TEXT NOT NULL,
        writing_style TEXT,
        custom_style_id TEXT,
        output_language TEXT,
        output_script TEXT,
        correction_level TEXT,
        enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS saved_meetings (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        mode TEXT NOT NULL,
        output_language TEXT NOT NULL,
        output_script TEXT NOT NULL,
        started_at TEXT NOT NULL,
        ended_at TEXT NOT NULL,
        duration_ms INTEGER NOT NULL,
        segments_json TEXT NOT NULL,
        summary_json TEXT,
        created_at TEXT NOT NULL
      );
    `);
  }

  getSettings(): AppSettings {
    const row = this.db
      .prepare("SELECT json FROM settings WHERE id = 1")
      .get() as { json: string } | undefined;

    if (!row) {
      return { ...DEFAULT_APP_SETTINGS };
    }

    try {
      const parsed = JSON.parse(row.json) as Partial<AppSettings>;
      return normalizeSettings(parsed);
    } catch {
      return { ...DEFAULT_APP_SETTINGS };
    }
  }

  updateSettings(patch: Partial<AppSettings>): AppSettings {
    const current = this.getSettings();
    const next = normalizeSettings({ ...current, ...patch });
    this.saveSettings(next);
    return next;
  }

  resetSettings(): AppSettings {
    const fresh = { ...DEFAULT_APP_SETTINGS };
    this.saveSettings(fresh);
    return fresh;
  }

  private saveSettings(settings: AppSettings): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO settings (id, json, updated_at)
         VALUES (1, ?, ?)
         ON CONFLICT(id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at`
      )
      .run(JSON.stringify(settings), now);
  }

  getEncryptedSecret(provider: ApiKeyProvider): string | undefined {
    const row = this.db
      .prepare("SELECT encrypted_value FROM secrets WHERE provider = ?")
      .get(provider) as { encrypted_value: string } | undefined;

    return row?.encrypted_value;
  }

  setEncryptedSecret(provider: ApiKeyProvider, encryptedBase64: string): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO secrets (provider, encrypted_value, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(provider) DO UPDATE SET encrypted_value = excluded.encrypted_value, updated_at = excluded.updated_at`
      )
      .run(provider, encryptedBase64, now);
  }

  deleteEncryptedSecret(provider: ApiKeyProvider): void {
    this.db.prepare("DELETE FROM secrets WHERE provider = ?").run(provider);
  }

  listSavedSecretProviders(): Set<ApiKeyProvider> {
    const rows = this.db
      .prepare("SELECT provider FROM secrets WHERE length(encrypted_value) > 0")
      .all() as Array<{ provider: ApiKeyProvider }>;

    return new Set(rows.map((r) => r.provider));
  }

  listDictionary(): DictionaryEntry[] {
    const rows = this.db
      .prepare(
        "SELECT id, term, spoken_variants_json, auto_learned, created_at FROM dictionary ORDER BY created_at DESC"
      )
      .all() as Array<{
      id: string;
      term: string;
      spoken_variants_json: string;
      auto_learned: number;
      created_at: string;
    }>;

    return rows.map((row) => ({
      id: row.id,
      term: row.term,
      spokenVariants: parseVariants(row.spoken_variants_json),
      autoLearned: row.auto_learned === 1,
      createdAt: row.created_at,
    }));
  }

  addDictionaryEntry(entry: NewDictionaryEntry): DictionaryEntry {
    const term = entry.term.trim();
    if (!term) {
      throw new Error("Dictionary term cannot be empty.");
    }

    const variants = (entry.spokenVariants ?? [])
      .map((v) => v.trim())
      .filter((v) => v.length > 0);
    const now = new Date().toISOString();

    const existing = this.db
      .prepare("SELECT id, spoken_variants_json, auto_learned, created_at FROM dictionary WHERE term = ?")
      .get(term) as
      | {
          id: string;
          spoken_variants_json: string;
          auto_learned: number;
          created_at: string;
        }
      | undefined;

    if (existing) {
      const mergedVariants = Array.from(
        new Set([...parseVariants(existing.spoken_variants_json), ...variants])
      );
      this.db
        .prepare("UPDATE dictionary SET term = ?, spoken_variants_json = ? WHERE id = ?")
        .run(term, JSON.stringify(mergedVariants), existing.id);

      return {
        id: existing.id,
        term,
        spokenVariants: mergedVariants,
        autoLearned: existing.auto_learned === 1,
        createdAt: existing.created_at,
      };
    }

    const id = randomUUID();
    const autoLearned = entry.autoLearned ? 1 : 0;
    this.db
      .prepare(
        `INSERT INTO dictionary (id, term, spoken_variants_json, auto_learned, created_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(id, term, JSON.stringify(variants), autoLearned, now);

    return {
      id,
      term,
      spokenVariants: variants,
      autoLearned: Boolean(entry.autoLearned),
      createdAt: now,
    };
  }

  deleteDictionaryEntry(id: string): void {
    this.db.prepare("DELETE FROM dictionary WHERE id = ?").run(id);
  }

  listHistory(limit = 50): DictationHistoryEntry[] {
    const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
    const rows = this.db
      .prepare(
        `SELECT id, raw_transcript, final_text, output_language, output_script,
                writing_style, correction_level, detected_language, speech_provider,
                transform_provider, target_app, insertion_method, stt_ms,
                transform_ms, total_ms, created_at
         FROM history
         ORDER BY created_at DESC
         LIMIT ?`
      )
      .all(safeLimit) as unknown as HistoryRow[];

    return rows.map(mapHistoryRow);
  }

  getHistoryEntry(id: string): DictationHistoryEntry | undefined {
    const row = this.db
      .prepare(
        `SELECT id, raw_transcript, final_text, output_language, output_script,
                writing_style, correction_level, detected_language, speech_provider,
                transform_provider, target_app, insertion_method, stt_ms,
                transform_ms, total_ms, created_at
         FROM history
         WHERE id = ?`
      )
      .get(id) as unknown as HistoryRow | undefined;

    return row ? mapHistoryRow(row) : undefined;
  }

  updateHistoryEntry(
    id: string,
    patch: { finalText: string }
  ): DictationHistoryEntry | undefined {
    const cleanText = patch.finalText.trim();
    if (!cleanText) {
      throw new Error("History entry text cannot be empty.");
    }

    const result = this.db
      .prepare("UPDATE history SET final_text = ? WHERE id = ?")
      .run(cleanText, id);

    if (result.changes === 0) {
      return undefined;
    }

    return this.getHistoryEntry(id);
  }

  addHistoryEntry(entry: NewDictationHistoryEntry): DictationHistoryEntry {
    const id = randomUUID();
    const createdAt = new Date().toISOString();

    this.db
      .prepare(
        `INSERT INTO history (
          id, raw_transcript, final_text, output_language, output_script,
          writing_style, correction_level, detected_language, speech_provider,
          transform_provider, target_app, insertion_method, stt_ms,
          transform_ms, total_ms, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        entry.rawTranscript,
        entry.finalText,
        entry.outputLanguage,
        entry.outputScript,
        entry.writingStyle,
        entry.correctionLevel,
        entry.detectedLanguage ?? null,
        entry.speechProvider,
        entry.transformProvider ?? null,
        entry.targetApp ?? null,
        entry.insertionMethod,
        entry.sttMs,
        entry.transformMs,
        entry.totalMs,
        createdAt
      );

    return {
      ...entry,
      id,
      createdAt,
    };
  }

  deleteHistoryEntry(id: string): void {
    this.db.prepare("DELETE FROM history WHERE id = ?").run(id);
  }

  clearHistory(): void {
    this.db.exec("DELETE FROM history;");
  }

  listCustomStyles(): CustomStyle[] {
    const rows = this.db
      .prepare(
        "SELECT id, name, base_style, instructions, created_at FROM custom_styles ORDER BY created_at DESC"
      )
      .all() as unknown as CustomStyleRow[];

    return rows.map(mapCustomStyleRow);
  }

  addCustomStyle(input: NewCustomStyle): CustomStyle {
    const name = input.name.trim();
    const instructions = input.instructions.trim();
    if (!name || !instructions) {
      throw new Error("Custom style name and instructions are required.");
    }

    const baseStyle = input.baseStyle ?? "professional";
    const existing = this.db
      .prepare("SELECT id, created_at FROM custom_styles WHERE name = ?")
      .get(name) as { id: string; created_at: string } | undefined;

    if (existing) {
      this.db
        .prepare("UPDATE custom_styles SET name = ?, base_style = ?, instructions = ? WHERE id = ?")
        .run(name, baseStyle, instructions, existing.id);
      return {
        id: existing.id,
        name,
        baseStyle,
        instructions,
        createdAt: existing.created_at,
      };
    }

    const id = randomUUID();
    const createdAt = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO custom_styles (id, name, base_style, instructions, created_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(id, name, baseStyle, instructions, createdAt);

    return {
      id,
      name,
      baseStyle,
      instructions,
      createdAt,
    };
  }

  deleteCustomStyle(id: string): void {
    this.db.prepare("DELETE FROM custom_styles WHERE id = ?").run(id);
    this.db
      .prepare("UPDATE app_rules SET custom_style_id = NULL WHERE custom_style_id = ?")
      .run(id);

    const current = this.getSettings();
    if (current.activeCustomStyleId === id) {
      this.updateSettings({ activeCustomStyleId: undefined });
    }
  }

  listAppRules(): AppStyleRule[] {
    const rows = this.db
      .prepare(
        `SELECT id, app_pattern, label, writing_style, custom_style_id,
                output_language, output_script, correction_level, enabled, created_at
         FROM app_rules
         ORDER BY created_at DESC`
      )
      .all() as unknown as AppRuleRow[];

    return rows.map(mapAppRuleRow);
  }

  addAppRule(input: NewAppStyleRule): AppStyleRule {
    const appPattern = input.appPattern.trim();
    if (!appPattern) {
      throw new Error("App pattern cannot be empty.");
    }

    const label = input.label?.trim() || appPattern;
    const enabled = input.enabled ?? true;
    const existing = this.db
      .prepare("SELECT id, created_at FROM app_rules WHERE app_pattern = ?")
      .get(appPattern) as { id: string; created_at: string } | undefined;

    if (existing) {
      this.db
        .prepare(
          `UPDATE app_rules
           SET app_pattern = ?, label = ?, writing_style = ?, custom_style_id = ?,
               output_language = ?, output_script = ?, correction_level = ?, enabled = ?
           WHERE id = ?`
        )
        .run(
          appPattern,
          label,
          input.writingStyle ?? null,
          input.customStyleId ?? null,
          input.outputLanguage ?? null,
          input.outputScript ?? null,
          input.correctionLevel ?? null,
          enabled ? 1 : 0,
          existing.id
        );

      return {
        id: existing.id,
        appPattern,
        label,
        writingStyle: input.writingStyle,
        customStyleId: input.customStyleId,
        outputLanguage: input.outputLanguage,
        outputScript: input.outputScript,
        correctionLevel: input.correctionLevel,
        enabled,
        createdAt: existing.created_at,
      };
    }

    const id = randomUUID();
    const createdAt = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO app_rules (
          id, app_pattern, label, writing_style, custom_style_id,
          output_language, output_script, correction_level, enabled, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        appPattern,
        label,
        input.writingStyle ?? null,
        input.customStyleId ?? null,
        input.outputLanguage ?? null,
        input.outputScript ?? null,
        input.correctionLevel ?? null,
        enabled ? 1 : 0,
        createdAt
      );

    return {
      id,
      appPattern,
      label,
      writingStyle: input.writingStyle,
      customStyleId: input.customStyleId,
      outputLanguage: input.outputLanguage,
      outputScript: input.outputScript,
      correctionLevel: input.correctionLevel,
      enabled,
      createdAt,
    };
  }

  setAppRuleEnabled(id: string, enabled: boolean): void {
    this.db
      .prepare("UPDATE app_rules SET enabled = ? WHERE id = ?")
      .run(enabled ? 1 : 0, id);
  }

  deleteAppRule(id: string): void {
    this.db.prepare("DELETE FROM app_rules WHERE id = ?").run(id);
  }

  /**
   * Lists explicitly saved meeting notes. Nothing is inserted automatically during a meeting.
   */
  listSavedMeetings(limit = 50): SavedMeetingRecord[] {
    const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
    const rows = this.db
      .prepare(
        `SELECT id, title, mode, output_language, output_script,
                started_at, ended_at, duration_ms, segments_json, summary_json, created_at
         FROM saved_meetings
         ORDER BY created_at DESC
         LIMIT ?`
      )
      .all(safeLimit) as unknown as SavedMeetingRow[];

    return rows.map(mapSavedMeetingRow);
  }

  saveMeetingRecord(record: SavedMeetingRecord): SavedMeetingRecord {
    const id = record.id.trim() || randomUUID();
    const createdAt = record.createdAt || new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO saved_meetings (
          id, title, mode, output_language, output_script,
          started_at, ended_at, duration_ms, segments_json, summary_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          title = excluded.title,
          segments_json = excluded.segments_json,
          summary_json = excluded.summary_json`
      )
      .run(
        id,
        record.title,
        record.mode,
        record.outputLanguage,
        record.outputScript,
        record.startedAt,
        record.endedAt,
        Math.max(0, Math.round(record.durationMs)),
        JSON.stringify(record.segments),
        record.summary ? JSON.stringify(record.summary) : null,
        createdAt
      );

    return { ...record, id, createdAt };
  }

  deleteSavedMeeting(id: string): void {
    this.db.prepare("DELETE FROM saved_meetings WHERE id = ?").run(id);
  }

  close(): void {
    this.db.close();
  }
}

interface HistoryRow {
  id: string;
  raw_transcript: string;
  final_text: string;
  output_language: string;
  output_script: DictationHistoryEntry["outputScript"];
  writing_style: DictationHistoryEntry["writingStyle"];
  correction_level: DictationHistoryEntry["correctionLevel"];
  detected_language: string | null;
  speech_provider: string;
  transform_provider: string | null;
  target_app: string | null;
  insertion_method: InsertionMethod;
  stt_ms: number;
  transform_ms: number;
  total_ms: number;
  created_at: string;
}

interface CustomStyleRow {
  id: string;
  name: string;
  base_style: CustomStyle["baseStyle"];
  instructions: string;
  created_at: string;
}

interface AppRuleRow {
  id: string;
  app_pattern: string;
  label: string;
  writing_style: AppStyleRule["writingStyle"] | null;
  custom_style_id: string | null;
  output_language: string | null;
  output_script: AppStyleRule["outputScript"] | null;
  correction_level: AppStyleRule["correctionLevel"] | null;
  enabled: number;
  created_at: string;
}

function mapHistoryRow(row: HistoryRow): DictationHistoryEntry {
  return {
    id: row.id,
    rawTranscript: row.raw_transcript,
    finalText: row.final_text,
    outputLanguage: row.output_language,
    outputScript: row.output_script,
    writingStyle: row.writing_style,
    correctionLevel: row.correction_level,
    detectedLanguage: row.detected_language ?? undefined,
    speechProvider: row.speech_provider,
    transformProvider: row.transform_provider ?? undefined,
    targetApp: row.target_app ?? undefined,
    insertionMethod: row.insertion_method,
    sttMs: row.stt_ms,
    transformMs: row.transform_ms,
    totalMs: row.total_ms,
    createdAt: row.created_at,
  };
}

function mapCustomStyleRow(row: CustomStyleRow): CustomStyle {
  return {
    id: row.id,
    name: row.name,
    baseStyle: row.base_style,
    instructions: row.instructions,
    createdAt: row.created_at,
  };
}

function mapAppRuleRow(row: AppRuleRow): AppStyleRule {
  return {
    id: row.id,
    appPattern: row.app_pattern,
    label: row.label,
    writingStyle: row.writing_style ?? undefined,
    customStyleId: row.custom_style_id ?? undefined,
    outputLanguage: row.output_language ?? undefined,
    outputScript: row.output_script ?? undefined,
    correctionLevel: row.correction_level ?? undefined,
    enabled: row.enabled === 1,
    createdAt: row.created_at,
  };
}

function parseVariants(rawJson: string): string[] {
  try {
    const parsed = JSON.parse(rawJson);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

interface SavedMeetingRow {
  id: string;
  title: string;
  mode: SavedMeetingRecord["mode"];
  output_language: string;
  output_script: SavedMeetingRecord["outputScript"];
  started_at: string;
  ended_at: string;
  duration_ms: number;
  segments_json: string;
  summary_json: string | null;
  created_at: string;
}

function mapSavedMeetingRow(row: SavedMeetingRow): SavedMeetingRecord {
  let segments: MeetingSegment[] = [];
  try {
    const parsed = JSON.parse(row.segments_json);
    if (Array.isArray(parsed)) segments = parsed as MeetingSegment[];
  } catch {
    segments = [];
  }

  let summary: MeetingSummary | undefined;
  if (row.summary_json) {
    try {
      summary = JSON.parse(row.summary_json) as MeetingSummary;
    } catch {
      summary = undefined;
    }
  }

  return {
    id: row.id,
    title: row.title,
    mode: row.mode,
    outputLanguage: row.output_language,
    outputScript: row.output_script,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    durationMs: row.duration_ms,
    segments,
    ...(summary ? { summary } : {}),
    createdAt: row.created_at,
  };
}
