import { existsSync } from "node:fs";
import path from "node:path";
import type { ApiKeyProvider } from "@flow/core";
import { ENV_VAR_BY_PROVIDER } from "./secret-store.js";

const PROVIDER_BY_ENV_VAR = new Map<string, ApiKeyProvider>(
  Object.entries(ENV_VAR_BY_PROVIDER).map(([provider, envName]) => [
    envName,
    provider as ApiKeyProvider,
  ])
);

const PLACEHOLDER_VALUE_RE = /^your_[a-z0-9_]+$/i;

/**
 * Extracts supported Vaani API keys from `.env` file contents for OS-keychain import.
 */
export function parseEnvApiKeys(
  content: string
): Partial<Record<ApiKeyProvider, string>> {
  const parsed: Partial<Record<ApiKeyProvider, string>> = {};

  for (const rawLine of content.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const line = trimmed.startsWith("export ")
      ? trimmed.slice("export ".length).trimStart()
      : trimmed;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;

    const envName = line.slice(0, eqIndex).trim();
    const provider = PROVIDER_BY_ENV_VAR.get(envName);
    if (!provider) continue;

    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith("\"") && value.endsWith("\"") && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, "");
    }

    value = value.trim();
    if (!value || PLACEHOLDER_VALUE_RE.test(value)) continue;

    parsed[provider] = value;
  }

  return parsed;
}

/**
 * Loads local .env values (if present) during development without ever throwing
 * when packaged for end users without a .env file.
 */
export function loadLocalEnv(searchRoots: string[]): string | undefined {
  const checked = new Set<string>();

  for (const root of searchRoots) {
    const candidates = [
      path.resolve(root, ".env"),
      path.resolve(root, "..", ".env"),
      path.resolve(root, "..", "..", ".env"),
    ];

    for (const candidate of candidates) {
      if (checked.has(candidate)) continue;
      checked.add(candidate);

      if (existsSync(candidate)) {
        try {
          process.loadEnvFile(candidate);
          return candidate;
        } catch {
          // Ignore malformed optional .env entries
        }
      }
    }
  }

  return undefined;
}
