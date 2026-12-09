import { describe, expect, it } from "vitest";
import { getWorkspaceSmokeSummary } from "../src/index.js";

describe("@flow/desktop workspace link", () => {
  it("reads app metadata and language info from @flow/core", () => {
    expect(getWorkspaceSmokeSummary()).toEqual({
      appName: "Flow",
      version: "0.1.0",
      defaultLanguageName: "English",
    });
  });
});
