import { describe, expect, it } from "vitest";
import {
  DEFAULT_APP_SETTINGS,
  buildTransformPrompt,
  chooseSmartSpeechPlan,
  extractDictionarySuggestions,
  formatActiveAppLabel,
  matchAppStyleRule,
  normalizeSettings,
  resolveEffectiveDictationConfig,
  runDictationPipeline,
  type AppStyleRule,
  type CustomStyle,
  type SpeechProvider,
  type TextTransformProvider,
} from "../src/index.js";

describe("dictionary correction learning", () => {
  it("extracts spelling and multi-word phrase corrections with spoken variants", () => {
    const suggestions = extractDictionarySuggestions(
      "Hey nain, let us open anti gravity tomorrow.",
      "Hey Nayan, let us open Antigravity tomorrow."
    );

    expect(suggestions).toEqual([
      { term: "Nayan", spokenVariants: ["nain"] },
      { term: "Antigravity", spokenVariants: ["anti gravity"] },
    ]);
  });

  it("extracts capitalization fixes without redundant case-identical spoken variants", () => {
    const suggestions = extractDictionarySuggestions(
      "We are testing sarvam today.",
      "We are testing Sarvam today."
    );

    expect(suggestions).toEqual([{ term: "Sarvam", spokenVariants: [] }]);
  });

  it("supports Indic scripts with combining vowel marks", () => {
    const suggestions = extractDictionarySuggestions(
      "मेरा नाम नयन है",
      "मेरा नाम नायन है"
    );

    expect(suggestions).toEqual([{ term: "नायन", spokenVariants: ["नयन"] }]);
  });

  it("ignores punctuation-only tweaks and whole-sentence rewrites", () => {
    expect(
      extractDictionarySuggestions("Hello world how are you", "Hello world, how are you?")
    ).toEqual([]);

    expect(
      extractDictionarySuggestions(
        "Okay let us meet at five near the metro station today.",
        "Actually cancel everything we talked about and email the finance team tomorrow morning."
      )
    ).toEqual([]);
  });
});

describe("per-app rules and custom styles", () => {
  const customStyles: CustomStyle[] = [
    {
      id: "style-founder",
      name: "Founder crisp",
      baseStyle: "professional",
      instructions: "Use ultra-short bullet points and direct action verbs.",
      createdAt: "2026-12-11T00:00:00.000Z",
    },
  ];

  const rules: AppStyleRule[] = [
    {
      id: "rule-chrome",
      appPattern: "chrome",
      label: "Chrome",
      writingStyle: "formal",
      enabled: true,
      createdAt: "2026-12-11T00:00:00.000Z",
    },
    {
      id: "rule-whatsapp",
      appPattern: "whatsapp",
      label: "WhatsApp",
      writingStyle: "casual",
      outputLanguage: "hi",
      outputScript: "roman",
      enabled: true,
      createdAt: "2026-12-11T00:00:00.000Z",
    },
    {
      id: "rule-disabled",
      appPattern: "notepad",
      label: "Notepad",
      writingStyle: "exact",
      enabled: false,
      createdAt: "2026-12-11T00:00:00.000Z",
    },
  ];

  it("prefers exact app match, then app substring, then window title, and formats browser labels", () => {
    const chromeAppRule = matchAppStyleRule(
      { appName: "chrome", windowTitle: "Docs - Google Chrome" },
      rules
    );
    expect(chromeAppRule?.id).toBe("rule-chrome");

    const webAppInChrome = matchAppStyleRule(
      { appName: "chrome", windowTitle: "WhatsApp — Google Chrome" },
      rules
    );
    expect(webAppInChrome?.id).toBe("rule-whatsapp");

    const nonBrowserAppBeatsTitle = matchAppStyleRule(
      { appName: "code", windowTitle: "whatsapp-clone - Visual Studio Code" },
      [
        ...rules,
        {
          id: "rule-code",
          appPattern: "code",
          label: "VS Code",
          writingStyle: "exact",
          enabled: true,
          createdAt: "2026-12-11T00:00:00.000Z",
        },
      ]
    );
    expect(nonBrowserAppBeatsTitle?.id).toBe("rule-code");

    expect(
      formatActiveAppLabel({ appName: "chrome", windowTitle: "WhatsApp Web - Google Chrome" })
    ).toBe("WhatsApp Web (chrome)");

    expect(
      matchAppStyleRule({ appName: "notepad", windowTitle: "notes.txt - Notepad" }, rules)
    ).toBeUndefined();
  });

  it("merges active custom styles and matched per-app overrides into prompt & pipeline", async () => {
    const base = normalizeSettings({
      ...DEFAULT_APP_SETTINGS,
      correctionLevel: "raw",
      outputLanguage: "en",
      activeCustomStyleId: "style-founder",
    });
    expect(base.activeCustomStyleId).toBe("style-founder");

    const resolved = resolveEffectiveDictationConfig(base, {
      activeWindow: { appName: "Code", windowTitle: "flow - Visual Studio Code" },
      appRules: rules,
      customStyles,
    });

    expect(resolved.effectiveSettings.writingStyle).toBe("professional");
    expect(resolved.customStyleInstructions).toContain("ultra-short bullet points");
    expect(resolved.targetAppLabel).toBe("Code");

    const plan = chooseSmartSpeechPlan(
      {
        outputLanguage: resolved.effectiveSettings.outputLanguage,
        outputScript: resolved.effectiveSettings.outputScript,
        correctionLevel: resolved.effectiveSettings.correctionLevel,
        customStyleInstructions: resolved.customStyleInstructions,
      },
      "sarvam"
    );
    expect(plan.canSkipTransform).toBe(false);

    const prompt = buildTransformPrompt("launch tomorrow morning", {
      outputLanguage: resolved.effectiveSettings.outputLanguage,
      outputScript: resolved.effectiveSettings.outputScript,
      writingStyle: resolved.effectiveSettings.writingStyle,
      correctionLevel: resolved.effectiveSettings.correctionLevel,
      customStyleInstructions: resolved.customStyleInstructions,
    });
    expect(prompt.systemInstruction).toContain("ultra-short bullet points");

    const speechProvider: SpeechProvider = {
      id: "sarvam",
      displayName: "Sarvam AI",
      async transcribe() {
        return {
          text: "ship feature tomorrow",
          detectedLanguage: "en",
          providerId: "sarvam",
          providerName: "Sarvam AI",
          model: "saaras:v4",
          latencyMs: 120,
        };
      },
    };

    let receivedCustomInstructions: string | undefined;
    const textProvider: TextTransformProvider = {
      id: "gemini",
      displayName: "Gemini",
      async transform(req) {
        receivedCustomInstructions = req.customStyleInstructions;
        return {
          text: "- Ship feature tomorrow",
          providerId: "gemini",
          providerName: "Gemini",
          model: "gemini-3.5-flash-lite",
          latencyMs: 90,
        };
      },
    };

    const output = await runDictationPipeline({
      audioWav: new Uint8Array([1, 2, 3]),
      durationMs: 900,
      settings: resolved.effectiveSettings,
      customStyleInstructions: resolved.customStyleInstructions,
      speechProviders: [speechProvider],
      textProviders: [textProvider],
    });

    expect(output.skippedTransform).toBe(false);
    expect(receivedCustomInstructions).toBe(resolved.customStyleInstructions);
    expect(output.finalText).toBe("- Ship feature tomorrow");
  });
});
