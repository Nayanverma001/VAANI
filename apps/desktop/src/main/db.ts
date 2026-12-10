import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  DEFAULT_APP_SETTINGS,
  normalizeSettings,
  type ApiKeyProvider,
  type AppSettings,
  type DictationHistoryEntry,
  type DictionaryEntry,
  type InsertionMethod,
  type NewDictationHistoryEntry,
  type NewDictionaryEntry,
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
      .all(safeLimit) as Array<{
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
    }>;

    return rows.map((row) => ({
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
    }));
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

  close(): void {
    this.db.close();
  }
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
