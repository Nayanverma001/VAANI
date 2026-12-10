import { existsSync } from "node:fs";
import path from "node:path";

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
