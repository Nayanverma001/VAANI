import electron from "electron";

const { safeStorage } = electron;
import type { FlowDatabase } from "./db.js";
import { EncryptedSecretStore } from "./secret-store.js";

/**
 * Creates a SecretStore backed by Electron's built-in safeStorage
 * (Windows DPAPI on Windows, Keychain on macOS).
 */
export function createElectronSecretStore(db: FlowDatabase): EncryptedSecretStore {
  return new EncryptedSecretStore(db, {
    isEncryptionAvailable: () => safeStorage.isEncryptionAvailable(),
    encryptString: (plainText: string) => safeStorage.encryptString(plainText),
    decryptString: (encrypted: Buffer) => safeStorage.decryptString(encrypted),
  });
}
