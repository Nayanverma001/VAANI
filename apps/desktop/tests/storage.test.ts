import { describe, expect, it } from "vitest";
import { DEFAULT_APP_SETTINGS } from "@flow/core";
import { FlowDatabase } from "../src/main/db.js";
import { parseEnvApiKeys } from "../src/main/env.js";
import { EncryptedSecretStore, type EncryptionBackend } from "../src/main/secret-store.js";

function createMockEncryption(available = true): EncryptionBackend {
  return {
    isEncryptionAvailable: () => available,
    encryptString: (plainText) => Buffer.from(`enc:${plainText}`, "utf8"),
    decryptString: (encrypted) => {
      const text = encrypted.toString("utf8");
      if (!text.startsWith("enc:")) {
        throw new Error("Invalid ciphertext");
      }
      return text.slice(4);
    },
  };
}

describe("FlowDatabase settings & EncryptedSecretStore", () => {
  it("returns default settings initially and persists updates in SQLite", () => {
    const db = new FlowDatabase(":memory:");
    try {
      expect(db.getSettings()).toEqual(DEFAULT_APP_SETTINGS);

      const updated = db.updateSettings({
        outputLanguage: "hi",
        outputScript: "roman",
        writingStyle: "professional",
      });

      expect(updated.outputLanguage).toBe("hi");
      expect(updated.outputScript).toBe("roman");
      expect(updated.writingStyle).toBe("professional");
      expect(db.getSettings()).toEqual(updated);

      const reset = db.resetSettings();
      expect(reset).toEqual(DEFAULT_APP_SETTINGS);
      expect(db.getSettings()).toEqual(DEFAULT_APP_SETTINGS);
    } finally {
      db.close();
    }
  });

  it("encrypts API keys before storing them in SQLite and hides secrets from key status", () => {
    const db = new FlowDatabase(":memory:");
    const previousEnv = process.env["SARVAM_API_KEY"];
    delete process.env["SARVAM_API_KEY"];

    try {
      const secrets = new EncryptedSecretStore(db, createMockEncryption(true));
      expect(secrets.getKeyStatus().sarvam).toBe(false);
      expect(secrets.getKeySources().sarvam).toBe("missing");

      secrets.setKey("sarvam", "  sk_test_12345  ");
      expect(secrets.getKeyStatus().sarvam).toBe(true);
      expect(secrets.getKeySources().sarvam).toBe("keychain");

      // Raw database value must never equal plaintext
      const rawStored = db.getEncryptedSecret("sarvam");
      expect(rawStored).toBeDefined();
      expect(rawStored).not.toContain("sk_test_12345");

      expect(secrets.getDecryptedKey("sarvam")).toBe("sk_test_12345");

      secrets.deleteKey("sarvam");
      expect(secrets.getKeyStatus().sarvam).toBe(false);
      expect(secrets.getDecryptedKey("sarvam")).toBeUndefined();
    } finally {
      if (previousEnv !== undefined) {
        process.env["SARVAM_API_KEY"] = previousEnv;
      }
      db.close();
    }
  });

  it("falls back to environment variables when no keychain key is saved", () => {
    const db = new FlowDatabase(":memory:");
    const previousEnv = process.env["GROQ_API_KEY"];
    process.env["GROQ_API_KEY"] = "gsk_from_env";

    try {
      const secrets = new EncryptedSecretStore(db, createMockEncryption(true));
      expect(secrets.getKeySources().groq).toBe("env");
      expect(secrets.getKeyStatus().groq).toBe(true);
      expect(secrets.getDecryptedKey("groq")).toBe("gsk_from_env");

      secrets.setKey("groq", "gsk_from_keychain");
      expect(secrets.getKeySources().groq).toBe("keychain");
      expect(secrets.getDecryptedKey("groq")).toBe("gsk_from_keychain");
    } finally {
      if (previousEnv === undefined) {
        delete process.env["GROQ_API_KEY"];
      } else {
        process.env["GROQ_API_KEY"] = previousEnv;
      }
      db.close();
    }
  });

  it("stores, merges spoken variants, and deletes dictionary entries in SQLite", () => {
    const db = new FlowDatabase(":memory:");
    try {
      expect(db.listDictionary()).toEqual([]);

      const first = db.addDictionaryEntry({
        term: "Antigravity",
        spokenVariants: ["anti gravity"],
      });
      expect(first.term).toBe("Antigravity");
      expect(first.spokenVariants).toEqual(["anti gravity"]);

      // Adding same term case-insensitively merges spoken variants without duplicating row
      const merged = db.addDictionaryEntry({
        term: "Antigravity",
        spokenVariants: ["anti-gravity", "anti gravity"],
      });
      expect(merged.id).toBe(first.id);
      expect(merged.spokenVariants).toEqual(["anti gravity", "anti-gravity"]);
      expect(db.listDictionary()).toHaveLength(1);

      db.deleteDictionaryEntry(first.id);
      expect(db.listDictionary()).toHaveLength(0);
    } finally {
      db.close();
    }
  });

  it("logs, lists, deletes, and clears dictation history in SQLite", () => {
    const db = new FlowDatabase(":memory:");
    try {
      expect(db.listHistory()).toEqual([]);

      const entry = db.addHistoryEntry({
        rawTranscript: "kal milte hain",
        finalText: "Let's meet tomorrow.",
        outputLanguage: "en",
        outputScript: "native",
        writingStyle: "casual",
        correctionLevel: "light",
        detectedLanguage: "hi-IN",
        speechProvider: "Sarvam AI (saaras:v4)",
        transformProvider: "Google Gemini (gemini-3.5-flash-lite)",
        targetApp: "External App",
        insertionMethod: "clipboard-paste",
        sttMs: 520,
        transformMs: 410,
        totalMs: 930,
      });

      expect(entry.id).toBeTruthy();
      expect(db.listHistory()).toHaveLength(1);
      expect(db.listHistory()[0]?.insertionMethod).toBe("clipboard-paste");

      const updatedHistory = db.updateHistoryEntry(entry.id, {
        finalText: "Let's meet at 5 PM tomorrow.",
      });
      expect(updatedHistory?.finalText).toBe("Let's meet at 5 PM tomorrow.");
      expect(db.getHistoryEntry(entry.id)?.finalText).toBe("Let's meet at 5 PM tomorrow.");

      db.deleteHistoryEntry(entry.id);
      expect(db.listHistory()).toHaveLength(0);

      db.addHistoryEntry({
        rawTranscript: "hello",
        finalText: "Hello.",
        outputLanguage: "en",
        outputScript: "native",
        writingStyle: "casual",
        correctionLevel: "light",
        speechProvider: "Groq",
        insertionMethod: "manual-only",
        sttMs: 300,
        transformMs: 200,
        totalMs: 500,
      });
      db.clearHistory();
      expect(db.listHistory()).toHaveLength(0);
    } finally {
      db.close();
    }
  });

  it("stores, updates, and deletes custom styles and per-app rules in SQLite", () => {
    const db = new FlowDatabase(":memory:");
    try {
      const style = db.addCustomStyle({
        name: "Founder crisp",
        baseStyle: "professional",
        instructions: "Keep replies under 3 bullet points.",
      });
      expect(db.listCustomStyles()).toHaveLength(1);
      db.updateSettings({ activeCustomStyleId: style.id });
      expect(db.getSettings().activeCustomStyleId).toBe(style.id);

      const rule = db.addAppRule({
        appPattern: "whatsapp",
        label: "WhatsApp",
        writingStyle: "casual",
        customStyleId: style.id,
        outputLanguage: "hi",
        outputScript: "roman",
      });
      expect(db.listAppRules()).toHaveLength(1);
      expect(rule.enabled).toBe(true);

      db.setAppRuleEnabled(rule.id, false);
      expect(db.listAppRules()[0]?.enabled).toBe(false);

      // Deleting custom style clears references cleanly
      db.deleteCustomStyle(style.id);
      expect(db.listCustomStyles()).toHaveLength(0);
      expect(db.listAppRules()[0]?.customStyleId).toBeUndefined();
      expect(db.getSettings().activeCustomStyleId).toBeUndefined();

      db.deleteAppRule(rule.id);
      expect(db.listAppRules()).toHaveLength(0);
    } finally {
      db.close();
    }
  });

  it("throws when OS keychain encryption is unavailable", () => {
    const db = new FlowDatabase(":memory:");
    try {
      const secrets = new EncryptedSecretStore(db, createMockEncryption(false));
      expect(() => secrets.setKey("groq", "gsk_123")).toThrow(/unavailable/i);
    } finally {
      db.close();
    }
  });

  it("parses supported API keys cleanly from .env file content while ignoring comments and placeholders", () => {
    const parsed = parseEnvApiKeys(`
# Comment line
export SARVAM_API_KEY="sk_live_sarvam_1"
GROQ_API_KEY='gsk_live_groq_2'
GEMINI_API_KEY=AIza_live_3 # inline comment
OPENAI_API_KEY=your_openai_api_key_here
UNRELATED_VAR=hello
`);

    expect(parsed).toEqual({
      sarvam: "sk_live_sarvam_1",
      groq: "gsk_live_groq_2",
      gemini: "AIza_live_3",
    });
  });
});
