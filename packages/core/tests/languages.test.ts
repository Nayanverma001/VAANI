import { describe, expect, it } from "vitest";
import {
  APP_NAME,
  SUPPORTED_LANGUAGES,
  findLanguageByCode,
} from "../src/index.js";

describe("@flow/core starter setup", () => {
  it("exports basic app metadata", () => {
    expect(APP_NAME).toBe("Flow");
    expect(SUPPORTED_LANGUAGES.length).toBeGreaterThanOrEqual(11);
  });

  it("finds English and Indian languages by code", () => {
    const english = findLanguageByCode("en");
    const hindi = findLanguageByCode("HI");
    const tamil = findLanguageByCode("ta");

    expect(english?.supportsRomanScript).toBe(false);
    expect(hindi?.sarvamCode).toBe("hi-IN");
    expect(hindi?.supportsRomanScript).toBe(true);
    expect(tamil?.name).toBe("Tamil");
  });

  it("returns undefined for unknown language codes", () => {
    expect(findLanguageByCode("unknown-lang")).toBeUndefined();
  });
});
