import {
  API_KEY_PROVIDERS,
  type ApiKeyProvider,
  type ApiKeyStatus,
  type SecretStore,
} from "@flow/core";
import type { ApiKeySourceMap } from "../shared/ipc.js";
import type { FlowDatabase } from "./db.js";

export const ENV_VAR_BY_PROVIDER: Readonly<Record<ApiKeyProvider, string>> = {
  sarvam: "SARVAM_API_KEY",
  groq: "GROQ_API_KEY",
  gemini: "GEMINI_API_KEY",
  openai: "OPENAI_API_KEY",
  deepgram: "DEEPGRAM_API_KEY",
};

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
 * Plaintext keys are never written to disk, and .env keys work as a dev fallback.
 */
export class EncryptedSecretStore implements SecretStore {
  constructor(
    private readonly db: FlowDatabase,
    private readonly crypto: EncryptionBackend
  ) {}

  isAvailable(): boolean {
    return this.crypto.isEncryptionAvailable();
  }

  getKeySources(): ApiKeySourceMap {
    const saved = this.db.listSavedSecretProviders();
    const sources = {} as ApiKeySourceMap;

    for (const provider of API_KEY_PROVIDERS) {
      if (saved.has(provider)) {
        sources[provider] = "keychain";
      } else if (this.getEnvKey(provider)) {
        sources[provider] = "env";
      } else {
        sources[provider] = "missing";
      }
    }

    return sources;
  }

  getKeyStatus(): ApiKeyStatus {
    const sources = this.getKeySources();
    return {
      sarvam: sources.sarvam !== "missing",
      groq: sources.groq !== "missing",
      gemini: sources.gemini !== "missing",
      openai: sources.openai !== "missing",
      deepgram: sources.deepgram !== "missing",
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
   * Decrypts a saved keychain key, falling back to environment variables in dev.
   * Used exclusively in the Main process — never exposed to the Renderer UI.
   */
  getDecryptedKey(provider: ApiKeyProvider): string | undefined {
    const encryptedBase64 = this.db.getEncryptedSecret(provider);
    if (encryptedBase64 && this.isAvailable()) {
      try {
        const decrypted = this.crypto.decryptString(Buffer.from(encryptedBase64, "base64"));
        if (decrypted.trim().length > 0) {
          return decrypted.trim();
        }
      } catch {
        // Fall through to env fallback
      }
    }

    return this.getEnvKey(provider);
  }

  private getEnvKey(provider: ApiKeyProvider): string | undefined {
    const envName = ENV_VAR_BY_PROVIDER[provider];
    const value = process.env[envName]?.trim();
    return value && value.length > 0 ? value : undefined;
  }
}
