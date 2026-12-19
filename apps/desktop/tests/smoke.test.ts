import { describe, expect, it } from "vitest";
import { APP_NAME, APP_VERSION, findLanguageByCode } from "@flow/core";
import { IPC_CHANNELS } from "../src/shared/ipc.js";

describe("@flow/desktop workspace integration", () => {
  it("reads app metadata and language info from @flow/core", () => {
    expect(APP_NAME).toBe("Flow");
    expect(APP_VERSION).toBe("0.3.0");
    expect(findLanguageByCode("en")?.name).toBe("English");
  });

  it("defines unique IPC channel identifiers", () => {
    const channels = Object.values(IPC_CHANNELS);
    expect(new Set(channels).size).toBe(channels.length);
  });
});
