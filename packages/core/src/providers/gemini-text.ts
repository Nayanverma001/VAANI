import { buildTransformPrompt } from "../prompts/transform-prompt.js";
import {
  cleanModelOutputText,
  type TextTransformProvider,
  type TextTransformRequest,
  type TextTransformResult,
} from "./text-types.js";
import { ProviderError, normalizeFetchFailure, normalizeHttpError } from "./types.js";

export const GEMINI_INTERACTIONS_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/interactions";
export const GEMINI_TEXT_MODEL = "gemini-3.5-flash-lite";

export interface GeminiTextProviderOptions {
  apiKey: string;
  endpoint?: string;
  model?: string;
  fetchFn?: typeof fetch;
}

interface GeminiInteractionStep {
  type?: string;
  content?: Array<{ type?: string; text?: string }>;
}

interface GeminiInteractionResponse {
  steps?: GeminiInteractionStep[];
  outputs?: Array<{ type?: string; text?: string }>;
}

/**
 * Text transform provider using Google Gemini's modern Interactions API
 * (supports AQ. auth keys and minimal thinking for low latency).
 */
export class GeminiTextProvider implements TextTransformProvider {
  readonly id = "gemini";
  readonly displayName = "Google Gemini";

  private readonly apiKey: string;
  private readonly endpoint: string;
  private readonly model: string;
  private readonly fetchFn: typeof fetch;

  constructor(options: GeminiTextProviderOptions) {
    this.apiKey = options.apiKey.trim();
    this.endpoint = options.endpoint ?? GEMINI_INTERACTIONS_ENDPOINT;
    this.model = options.model ?? GEMINI_TEXT_MODEL;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  async transform(request: TextTransformRequest): Promise<TextTransformResult> {
    if (!this.apiKey) {
      throw new ProviderError({
        message: "Missing Gemini API key",
        code: "missing_key",
        providerId: this.id,
        retryable: true,
        userMessage: "Add your Gemini API key in Settings to use Gemini cleanup.",
      });
    }

    const prompt =
      request.promptOverride ??
      buildTransformPrompt(request.rawText, {
        outputLanguage: request.outputLanguage,
        outputScript: request.outputScript,
        writingStyle: request.writingStyle,
        correctionLevel: request.correctionLevel,
        customStyleInstructions: request.customStyleInstructions,
        dictionary: request.dictionary,
        detectedInputLanguage: request.detectedLanguage,
      });

    const controller = new AbortController();
    const timeoutMs = request.timeoutMs ?? 12_000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = Date.now();

    try {
      const response = await this.fetchFn(this.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
        body: JSON.stringify({
          model: this.model,
          store: false,
          system_instruction: prompt.systemInstruction,
          input: prompt.userPrompt,
          generation_config: {
            thinking_level: "minimal",
          },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await safeReadText(response);
        throw normalizeHttpError(this.id, this.displayName, response.status, errorText);
      }

      const data = (await response.json()) as GeminiInteractionResponse;
      const rawOutput = extractGeminiInteractionText(data);
      if (rawOutput === undefined) {
        throw new ProviderError({
          message: "Gemini Interactions response missing output text",
          code: "invalid_response",
          providerId: this.id,
          retryable: true,
          userMessage: "Gemini returned an unexpected response.",
        });
      }

      return {
        text: cleanModelOutputText(rawOutput),
        providerId: this.id,
        providerName: this.displayName,
        model: this.model,
        latencyMs: Date.now() - startedAt,
      };
    } catch (error) {
      throw normalizeFetchFailure(this.id, this.displayName, error);
    } finally {
      clearTimeout(timer);
    }
  }
}

function extractGeminiInteractionText(
  data: GeminiInteractionResponse
): string | undefined {
  if (Array.isArray(data.outputs)) {
    const textParts = data.outputs
      .filter((item) => typeof item.text === "string")
      .map((item) => item.text as string);
    if (textParts.length > 0) {
      return textParts.join("\n");
    }
  }

  if (Array.isArray(data.steps)) {
    for (let i = data.steps.length - 1; i >= 0; i--) {
      const step = data.steps[i];
      if (step?.type !== "model_output" || !Array.isArray(step.content)) continue;
      const textParts = step.content
        .filter((part) => typeof part.text === "string")
        .map((part) => part.text as string);
      if (textParts.length > 0) {
        return textParts.join("\n");
      }
    }
  }

  return undefined;
}

async function safeReadText(response: Response): Promise<string> {
  try {
    return (await response.text()).slice(0, 200);
  } catch {
    return "";
  }
}
