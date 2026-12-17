import { stripThinkTags } from "../explain/explain-service.js";
import { runWithProviderFallback } from "../providers/fallback-runner.js";
import { orderTextProviders } from "../providers/fallback-text.js";
import type { TextTransformProvider } from "../providers/text-types.js";
import { buildMeetingSummaryPrompt } from "../prompts/summary-prompt.js";
import type { OutputScript } from "../types/dictation.js";
import type { MeetingActionItem, MeetingSummary } from "../types/meeting.js";
import type { ProviderPreference } from "../types/settings.js";

function extractJsonObjectCandidate(raw: string): string {
  const cleaned = stripThinkTags(raw).trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(cleaned);
  const candidate = fenced?.[1]?.trim() ?? cleaned;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1);
  }
  return candidate;
}

function asCleanStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Parses and validates LLM summary JSON cleanly; returns undefined on malformed structure.
 */
export function parseAndValidateSummaryJson(raw: string): MeetingSummary | undefined {
  const candidate = extractJsonObjectCandidate(raw);
  if (!candidate.startsWith("{")) return undefined;

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    return undefined;
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return undefined;
  }

  const obj = parsed as Record<string, unknown>;
  if (typeof obj["shortSummary"] !== "string") return undefined;

  const highlights = asCleanStringArray(obj["highlights"]);
  const decisions = asCleanStringArray(obj["decisions"]);
  const openQuestions = asCleanStringArray(obj["openQuestions"]);
  if (!highlights || !decisions || !openQuestions) return undefined;

  if (!Array.isArray(obj["actionItems"])) return undefined;
  const actionItems: MeetingActionItem[] = [];
  for (const item of obj["actionItems"]) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return undefined;
    const rec = item as Record<string, unknown>;
    if (typeof rec["task"] !== "string" || !rec["task"].trim()) continue;
    const owner =
      typeof rec["owner"] === "string" && rec["owner"].trim()
        ? rec["owner"].trim()
        : undefined;
    const due =
      typeof rec["due"] === "string" && rec["due"].trim()
        ? rec["due"].trim()
        : undefined;
    actionItems.push({
      task: rec["task"].trim(),
      ...(owner ? { owner } : {}),
      ...(due ? { due } : {}),
    });
  }

  return {
    shortSummary: obj["shortSummary"].trim(),
    highlights,
    decisions,
    actionItems,
    openQuestions,
  };
}

export interface SummarizeMeetingResult {
  summary: MeetingSummary;
  providerName?: string;
}

/**
 * Summarizes meeting transcript via configured text providers; retries once on invalid JSON,
 * and falls back cleanly with `failedNote` rather than throwing away the transcript.
 */
export async function summarizeMeetingWithFallback(
  params: {
    segments: ReadonlyArray<{
      speakerLabel: string;
      text: string;
      markedImportant: boolean;
      offsetLabel: string;
    }>;
    outputLanguage: string;
    outputScript: OutputScript;
    preference?: ProviderPreference;
  },
  providers: readonly TextTransformProvider[]
): Promise<SummarizeMeetingResult> {
  if (params.segments.length === 0) {
    return {
      summary: {
        shortSummary: "No speech was captured during this meeting.",
        highlights: [],
        decisions: [],
        actionItems: [],
        openQuestions: [],
      },
    };
  }

  const orderedProviders = orderTextProviders(
    providers,
    params.preference ?? "auto"
  );

  for (let attempt = 0; attempt < 2; attempt++) {
    const prompt = buildMeetingSummaryPrompt({
      segments: params.segments,
      outputLanguage: params.outputLanguage,
      outputScript: params.outputScript,
      strictJsonRetry: attempt === 1,
    });

    try {
      const output = await runWithProviderFallback({
        orderedProviders,
        execute: (provider) =>
          provider.transform({
            rawText: "",
            outputLanguage: params.outputLanguage,
            outputScript: params.outputScript,
            writingStyle: "formal",
            correctionLevel: "light",
            promptOverride: prompt,
            timeoutMs: 20_000,
          }),
        missingKeyMessage: "Add a Gemini or Groq API key to generate AI meeting notes.",
        allFailedMessage: "Could not reach Gemini or Groq for meeting summary.",
        fallbackLabel: (first, reason, backup) =>
          `${first} unavailable (${reason}) — switched to ${backup}.`,
      });

      const validated = parseAndValidateSummaryJson(output.result.text);
      if (validated) {
        return {
          summary: validated,
          providerName: output.result.providerName,
        };
      }
    } catch {
      return {
        summary: {
          shortSummary: "",
          highlights: [],
          decisions: [],
          actionItems: [],
          openQuestions: [],
          failedNote:
            "Summary failed — your full meeting transcript is preserved below.",
        },
      };
    }
  }

  return {
    summary: {
      shortSummary: "",
      highlights: [],
      decisions: [],
      actionItems: [],
      openQuestions: [],
      failedNote:
        "Summary failed (invalid model JSON) — your full meeting transcript is preserved below.",
    },
  };
}
