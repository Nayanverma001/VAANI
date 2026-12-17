import { describe, expect, it } from "vitest";
import {
  DEFAULT_APP_SETTINGS,
  SAME_AS_SPOKEN_CODE,
  normalizeSettings,
} from "../src/index.js";

describe("settings normalization", () => {
  it("fills missing fields from defaults", () => {
    const result = normalizeSettings({ outputLanguage: "hi" });
    expect(result).toEqual({
      ...DEFAULT_APP_SETTINGS,
      outputLanguage: "hi",
    });
  });

  it("forces native script when English is selected", () => {
    const result = normalizeSettings({
      outputLanguage: "EN",
      outputScript: "roman",
    });
    expect(result.outputLanguage).toBe("en");
    expect(result.outputScript).toBe("native");
  });

  it("allows roman script for Indian languages and same-as-spoken mode", () => {
    const hindiRoman = normalizeSettings({
      outputLanguage: "hi",
      outputScript: "roman",
    });
    const sameSpokenRoman = normalizeSettings({
      outputLanguage: SAME_AS_SPOKEN_CODE,
      outputScript: "roman",
    });

    expect(hindiRoman.outputScript).toBe("roman");
    expect(sameSpokenRoman.outputLanguage).toBe("auto");
    expect(sameSpokenRoman.outputScript).toBe("roman");
  });

  it("falls back safely when invalid enum or empty hotkey is passed", () => {
    const result = normalizeSettings({
      hotkey: "   ",
      writingStyle: "invalid" as never,
      accentColor: "not-a-color",
      backgroundStyle: "broken" as never,
      fontStyle: "badfont" as never,
      orbStyle: "cube" as never,
    });
    expect(result.hotkey).toBe(DEFAULT_APP_SETTINGS.hotkey);
    expect(result.writingStyle).toBe(DEFAULT_APP_SETTINGS.writingStyle);
    expect(result.accentColor).toBe(DEFAULT_APP_SETTINGS.accentColor);
    expect(result.backgroundStyle).toBe(DEFAULT_APP_SETTINGS.backgroundStyle);
    expect(result.fontStyle).toBe(DEFAULT_APP_SETTINGS.fontStyle);
    expect(result.orbStyle).toBe(DEFAULT_APP_SETTINGS.orbStyle);
  });

  it("normalizes short 3-digit hex accents and accepts new theme, font, orb & background presets", () => {
    const result = normalizeSettings({
      theme: "ocean",
      accentColor: " #0EA ",
      backgroundStyle: "galaxy",
      fontStyle: "editorial",
      orbStyle: "wireframe",
    });
    expect(result.theme).toBe("ocean");
    expect(result.accentColor).toBe("#00eeaa");
    expect(result.backgroundStyle).toBe("galaxy");
    expect(result.fontStyle).toBe("editorial");
    expect(result.orbStyle).toBe("wireframe");

    const customFont = normalizeSettings({ fontStyle: "nightshade" });
    expect(customFont.fontStyle).toBe("nightshade");
    expect(normalizeSettings({ fontStyle: "story" }).fontStyle).toBe("story");
    expect(normalizeSettings({ fontStyle: "handwritten" }).fontStyle).toBe("handwritten");
  });

  it("validates Samjhao settings, hotkeys, and defaults cleanly", () => {
    const valid = normalizeSettings({
      samjhaoEnabled: false,
      samjhaoHotkey: "Ctrl+Shift+E",
      samjhaoLevel: "eli5",
      samjhaoOutputLanguage: "HI",
    });
    expect(valid.samjhaoEnabled).toBe(false);
    expect(valid.samjhaoHotkey).toBe("Ctrl+Shift+E");
    expect(valid.samjhaoLevel).toBe("eli5");
    expect(valid.samjhaoOutputLanguage).toBe("hi");

    const invalid = normalizeSettings({
      samjhaoHotkey: "UnknownKey",
      samjhaoLevel: "phd" as never,
      samjhaoOutputLanguage: "zz-invalid",
    });
    expect(invalid.samjhaoHotkey).toBe("Alt+Q");
    expect(invalid.samjhaoLevel).toBe("hinglish");
    expect(invalid.samjhaoOutputLanguage).toBe("follow");
  });

  it("normalizes Meeting Interpreter settings and prevents mark-hotkey collisions", () => {
    const valid = normalizeSettings({
      meetingMode: "interpret-captions",
      meetingOutputLanguage: "HI",
      meetingOutputScript: "roman",
      meetingVoiceEnabled: true,
      meetingOutputDeviceId: "headset-1",
      meetingMarkHotkey: "Ctrl+Shift+M",
    });
    expect(valid.meetingMode).toBe("interpret-captions");
    expect(valid.meetingOutputLanguage).toBe("hi");
    expect(valid.meetingOutputScript).toBe("roman");
    expect(valid.meetingVoiceEnabled).toBe(true);
    expect(valid.meetingOutputDeviceId).toBe("headset-1");
    expect(valid.meetingMarkHotkey).toBe("Ctrl+Shift+M");

    const english = normalizeSettings({
      meetingOutputLanguage: "EN",
      meetingOutputScript: "roman",
      meetingMarkHotkey: "Alt+M",
      hotkey: "Alt+M",
    });
    expect(english.meetingOutputLanguage).toBe("en");
    expect(english.meetingOutputScript).toBe("native");
    expect(english.meetingMarkHotkey).toBe("Ctrl+Shift+M");
  });
});
