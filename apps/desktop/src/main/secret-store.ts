import {
  API_KEY_PROVIDERS,
  type ApiKeyProvider,
  type ApiKeyStatus,
  type SecretStore,
} from "@flow/core";
import type { FlowDatabase } from "./db.js";

/**
 * Minimal OS encryption contract so keychain logic can be tested without Electron GUI.
 */
export interface EncryptionBackend {
  isEncryptionAvailable(): boolean;
  encryptString(plainText: string): Buffer;
  decryptString(encrypted: Buffer): string;
}

/**
 * Encrypts API keys using an OS encryption backend and persists only encrypted blobs in SQLite.
 * Plaintext keys are never written to disk.
 */
export class EncryptedSecretStore implements SecretStore {
  constructor(
    private readonly db: FlowDatabase,
    private readonly crypto: EncryptionBackend
  ) {}

  isAvailable(): boolean {
    return this.crypto.isEncryptionAvailable();
  }

  getKeyStatus(): ApiKeyStatus {
    const saved = this.db.listSavedSecretProviders();
    return {
      sarvam: saved.has("sarvam"),
      groq: saved.has("groq"),
      gemini: saved.has("gemini"),
      openai: saved.has("openai"),
      deepgram: saved.has("deepgram"),
    };
  }

  setKey(provider: ApiKeyProvider, apiKey: string): void {
    if (!API_KEY_PROVIDERS.includes(provider)) {
      throw new Error(`Unsupported API key provider: ${provider}`);
    }

    const trimmed = apiKey.trim();
    if (trimmed.length === 0) {
      this.deleteKey(provider);
      return;
    }

    if (!this.isAvailable()) {
      throw new Error("OS secure keychain storage is unavailable on this system.");
    }

    const encrypted = this.crypto.encryptString(trimmed).toString("base64");
    this.db.setEncryptedSecret(provider, encrypted);
  }

  deleteKey(provider: ApiKeyProvider): void {
    this.db.deleteEncryptedSecret(provider);
  }

  /**
   * Decrypts a saved API key for Main-process API calls only. Never expose this over IPC.
   */
  getDecryptedKey(provider: ApiKeyProvider): string | undefined {
    const encryptedBase64 = this.db.getEncryptedSecret(provider);
    if (!encryptedBase64 || !this.isAvailable()) {
      return undefined;
    }

    try {
      return this.crypto.decryptString(Buffer.from(encryptedBase64, "base64"));
    } catch {
      return undefined;
    }
  }
}
