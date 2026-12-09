import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  DEFAULT_APP_SETTINGS,
  normalizeSettings,
  type ApiKeyProvider,
  type AppSettings,
  type SettingsStore,
} from "@flow/core";

/**
 * Local SQLite storage for settings and OS-encrypted secrets.
 * Later steps will add dictionary and dictation history tables here as well.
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

  close(): void {
    this.db.close();
  }
}
