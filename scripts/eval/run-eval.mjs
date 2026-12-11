import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_EVAL_CASES,
  DEFAULT_EVAL_ROUTES,
  GeminiTextProvider,
  GroqSpeechProvider,
  GroqTextProvider,
  ProviderError,
  SarvamSpeechProvider,
  buildTransformPrompt,
  calculateWordAccuracy,
  estimateRouteCostUsd,
  formatEvalSummaryMarkdown,
  parseWavMetadata,
  runDictationPipeline,
} from "../../packages/core/dist/index.js";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, "..", "..");
const SAMPLES_DIR = path.join(SCRIPT_DIR, "samples");
const MANIFEST_PATH = path.join(SAMPLES_DIR, "manifest.json");
const REPORT_PATH = path.join(SCRIPT_DIR, "last-report.md");

function loadDotEnvIfPresent() {
  const envPath = path.join(REPO_ROOT, ".env");
  if (existsSync(envPath)) {
    try {
      process.loadEnvFile(envPath);
    } catch {
      // Ignore optional .env load failure
    }
  }
}

function loadCases(filterId) {
  let cases = [...DEFAULT_EVAL_CASES];
  if (existsSync(MANIFEST_PATH)) {
    const raw = JSON.parse(readFileSync(MANIFEST_PATH, "utf8"));
    if (Array.isArray(raw) && raw.length > 0) {
      cases = raw;
    }
  }
  return filterId ? cases.filter((c) => c.id === filterId) : cases;
}

function createSpeechProvider(providerId, keys) {
  if (providerId === "sarvam") {
    return keys.sarvam ? new SarvamSpeechProvider({ apiKey: keys.sarvam }) : undefined;
  }
  return keys.groq ? new GroqSpeechProvider({ apiKey: keys.groq }) : undefined;
}

function createTextProvider(providerId, keys) {
  if (providerId === "gemini") {
    return keys.gemini ? new GeminiTextProvider({ apiKey: keys.gemini }) : undefined;
  }
  return keys.groq ? new GroqTextProvider({ apiKey: keys.groq }) : undefined;
}

async function evaluateSingleRun(sample, route, keys, useMock) {
  const audioPath = path.join(SAMPLES_DIR, sample.audioFile);
  const hasWav = existsSync(audioPath);

  if (useMock) {
    const acc = calculateWordAccuracy(sample.expectedOutput, sample.expectedOutput);
    return {
      caseId: sample.id,
      caseLabel: sample.label,
      routeId: route.id,
      routeLabel: route.label,
      inputSource: hasWav ? "wav" : "transcript-dry-run",
      ok: true,
      outputText: sample.expectedOutput,
      expectedOutput: sample.expectedOutput,
      sttMs: hasWav ? 420 : 0,
      transformMs: 260,
      totalMs: hasWav ? 680 : 260,
      skippedTransform: false,
      accuracy: acc,
      estimatedCost: estimateRouteCostUsd({
        speechProviderId: hasWav ? route.speechProviderId : "none",
        speechDurationMs: hasWav ? 3200 : 0,
        transformProviderId: route.textProviderId,
        inputChars: sample.fallbackTranscript.length + 500,
        outputChars: sample.expectedOutput.length,
      }),
    };
  }

  const textProvider = createTextProvider(route.textProviderId, keys);
  if (!textProvider) {
    return {
      caseId: sample.id,
      caseLabel: sample.label,
      routeId: route.id,
      routeLabel: route.label,
      inputSource: hasWav ? "wav" : "transcript-dry-run",
      ok: false,
      outputText: "",
      expectedOutput: sample.expectedOutput,
      sttMs: 0,
      transformMs: 0,
      totalMs: 0,
      skippedTransform: false,
      accuracy: calculateWordAccuracy(sample.expectedOutput, ""),
      estimatedCost: estimateRouteCostUsd({
        speechProviderId: "none",
        speechDurationMs: 0,
      }),
      error: `Missing ${route.textProviderId} API key`,
    };
  }

  if (hasWav) {
    const wavBytes = new Uint8Array(readFileSync(audioPath));
    const meta = parseWavMetadata(wavBytes);
    const speechProvider = createSpeechProvider(route.speechProviderId, keys);
    if (!speechProvider) {
      return {
        caseId: sample.id,
        caseLabel: sample.label,
        routeId: route.id,
        routeLabel: route.label,
        inputSource: "wav",
        ok: false,
        outputText: "",
        expectedOutput: sample.expectedOutput,
        sttMs: 0,
        transformMs: 0,
        totalMs: 0,
        skippedTransform: false,
        accuracy: calculateWordAccuracy(sample.expectedOutput, ""),
        estimatedCost: estimateRouteCostUsd({
          speechProviderId: "none",
          speechDurationMs: 0,
        }),
        error: `Missing ${route.speechProviderId} API key`,
      };
    }

    try {
      const output = await runDictationPipeline({
        audioWav: wavBytes,
        durationMs: meta.valid && meta.durationMs > 0 ? meta.durationMs : 2500,
        settings: {
          outputLanguage: sample.outputLanguage,
          outputScript: sample.outputScript,
          writingStyle: sample.writingStyle,
          correctionLevel: sample.correctionLevel,
          providerPreference: route.preference,
        },
        speechProviders: [speechProvider],
        textProviders: [textProvider],
      });

      const promptChars = buildTransformPrompt(output.rawTranscript, {
        outputLanguage: sample.outputLanguage,
        outputScript: sample.outputScript,
        writingStyle: sample.writingStyle,
        correctionLevel: sample.correctionLevel,
      }).systemInstruction.length + output.rawTranscript.length;

      return {
        caseId: sample.id,
        caseLabel: sample.label,
        routeId: route.id,
        routeLabel: route.label,
        inputSource: "wav",
        ok: true,
        outputText: output.finalText,
        expectedOutput: sample.expectedOutput,
        sttMs: output.latency.sttMs,
        transformMs: output.latency.transformMs,
        totalMs: output.latency.totalMs,
        skippedTransform: output.skippedTransform,
        accuracy: calculateWordAccuracy(sample.expectedOutput, output.finalText),
        estimatedCost: estimateRouteCostUsd({
          speechProviderId: route.speechProviderId,
          speechDurationMs: meta.durationMs || 2500,
          transformProviderId: output.skippedTransform ? undefined : route.textProviderId,
          inputChars: promptChars,
          outputChars: output.finalText.length,
        }),
      };
    } catch (error) {
      return {
        caseId: sample.id,
        caseLabel: sample.label,
        routeId: route.id,
        routeLabel: route.label,
        inputSource: "wav",
        ok: false,
        outputText: "",
        expectedOutput: sample.expectedOutput,
        sttMs: 0,
        transformMs: 0,
        totalMs: 0,
        skippedTransform: false,
        accuracy: calculateWordAccuracy(sample.expectedOutput, ""),
        estimatedCost: estimateRouteCostUsd({
          speechProviderId: "none",
          speechDurationMs: 0,
        }),
        error: formatEvalError(error),
      };
    }
  }

  // No WAV recorded yet for this sample: evaluate real LLM translation/cleanup path directly
  try {
    const promptPreview = buildTransformPrompt(sample.fallbackTranscript, {
      outputLanguage: sample.outputLanguage,
      outputScript: sample.outputScript,
      writingStyle: sample.writingStyle,
      correctionLevel: sample.correctionLevel,
    });
    const res = await textProvider.transform({
      rawText: sample.fallbackTranscript,
      outputLanguage: sample.outputLanguage,
      outputScript: sample.outputScript,
      writingStyle: sample.writingStyle,
      correctionLevel: sample.correctionLevel,
    });

    return {
      caseId: sample.id,
      caseLabel: sample.label,
      routeId: route.id,
      routeLabel: route.label,
      inputSource: "transcript-dry-run",
      ok: true,
      outputText: res.text,
      expectedOutput: sample.expectedOutput,
      sttMs: 0,
      transformMs: res.latencyMs,
      totalMs: res.latencyMs,
      skippedTransform: false,
      accuracy: calculateWordAccuracy(sample.expectedOutput, res.text),
      estimatedCost: estimateRouteCostUsd({
        speechProviderId: "none",
        speechDurationMs: 0,
        transformProviderId: route.textProviderId,
        inputChars: promptPreview.systemInstruction.length + promptPreview.userPrompt.length,
        outputChars: res.text.length,
      }),
    };
  } catch (error) {
    return {
      caseId: sample.id,
      caseLabel: sample.label,
      routeId: route.id,
      routeLabel: route.label,
      inputSource: "transcript-dry-run",
      ok: false,
      outputText: "",
      expectedOutput: sample.expectedOutput,
      sttMs: 0,
      transformMs: 0,
      totalMs: 0,
      skippedTransform: false,
      accuracy: calculateWordAccuracy(sample.expectedOutput, ""),
      estimatedCost: estimateRouteCostUsd({
        speechProviderId: "none",
        speechDurationMs: 0,
      }),
      error: formatEvalError(error),
    };
  }
}

function formatEvalError(error) {
  if (error instanceof ProviderError) {
    return error.userMessage;
  }
  return error instanceof Error ? error.message : String(error);
}

async function main() {
  loadDotEnvIfPresent();

  const args = process.argv.slice(2);
  const useMock = args.includes("--mock");
  const saveReport = args.includes("--save");
  const caseArg = args.find((a) => a.startsWith("--case="))?.slice(7);

  const keys = {
    sarvam: process.env["SARVAM_API_KEY"]?.trim(),
    groq: process.env["GROQ_API_KEY"]?.trim(),
    gemini: process.env["GEMINI_API_KEY"]?.trim(),
  };

  const cases = loadCases(caseArg);
  if (cases.length === 0) {
    console.error("No matching eval cases found.");
    process.exitCode = 1;
    return;
  }

  // Deduplicate identical transform routes when running transcript-only fallback (sarvam-groq & groq-only share Groq text)
  const outcomes = [];
  console.log(`Flow Provider Evaluation (${cases.length} cases, mode: ${useMock ? "mock" : "live"})\n`);

  for (const sample of cases) {
    const wavExists = existsSync(path.join(SAMPLES_DIR, sample.audioFile));
    console.log(`Case: ${sample.label} [${wavExists ? "WAV audio" : "Transcript benchmark (no WAV yet)"}]`);

    for (const route of DEFAULT_EVAL_ROUTES) {
      const outcome = await evaluateSingleRun(sample, route, keys, useMock);
      outcomes.push(outcome);

      if (outcome.ok) {
        console.log(
          `  - ${route.id.padEnd(13)} | ${String(outcome.totalMs).padStart(4)} ms | acc=${String(outcome.accuracy.similarityPct).padStart(3)}% | "${outcome.outputText}"`
        );
      } else {
        console.log(`  - ${route.id.padEnd(13)} | FAILED: ${outcome.error}`);
      }
    }
    console.log("");
  }

  const markdown = formatEvalSummaryMarkdown(outcomes);
  console.log(markdown);

  if (saveReport) {
    writeFileSync(REPORT_PATH, `${markdown}\n`, "utf8");
    console.log(`\nSaved Markdown report to ${REPORT_PATH}`);
  }
}

void main();
