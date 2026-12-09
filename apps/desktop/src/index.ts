import { APP_NAME, APP_VERSION, findLanguageByCode } from "@flow/core";

/**
 * Temporary Step 1 helper proving @flow/desktop can import and use @flow/core.
 * Electron window, tray, and React UI will replace this in Step 2.
 */
export function getWorkspaceSmokeSummary(): {
  appName: string;
  version: string;
  defaultLanguageName: string;
} {
  const defaultLanguage = findLanguageByCode("en");

  return {
    appName: APP_NAME,
    version: APP_VERSION,
    defaultLanguageName: defaultLanguage?.name ?? "English",
  };
}
