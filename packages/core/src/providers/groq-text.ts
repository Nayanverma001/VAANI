import { buildTransformPrompt } from "../prompts/transform-prompt.js";
import {
  cleanModelOutputText,
  type TextTransformProvider,
  type TextTransformRequest,
  type TextTransformResult,
} from "./text-types.js";
import { ProviderError, normalizeFetchFailure, normalizeHttpError } from "./types.js";

export const GROQ_CHAT_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
export const GROQ_TEXT_MODEL = "qwen/qwen3.8-27b";

export interface GroqTextProviderOptions {
  apiKey: string;
  endpoint?: string;
  model?: string;
  fetchFn?: typeof fetch;
}

interface GroqChatResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

/**
 * Ultra-fast text cleanup and translation provider using Groq LPU inference.
 */
export class GroqTextProvider implements TextTransformProvider {
  readonly id = "groq";
  readonly displayName = "Groq LLM";

  private readonly apiKey: string;
  private readonly endpoint: string;
  private readonly model: string;
  private readonly fetchFn: typeof fetch;

  constructor(options: GroqTextProviderOptions) {
    this.apiKey = options.apiKey.trim();
    this.endpoint = options.endpoint ?? GROQ_CHAT_ENDPOINT;
    this.model = options.model ?? GROQ_TEXT_MODEL;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  async transform(request: TextTransformRequest): Promise<TextTransformResult> {
    if (!this.apiKey) {
      throw new ProviderError({
        message: "Missing Groq API key",
        code: "missing_key",
        providerId: this.id,
        retryable: true,
        userMessage: "Add your Groq API key in Settings to use Groq cleanup.",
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
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          reasoning_effort: "none",
          temperature: 0.2,
          messages: [
            { role: "system", content: prompt.systemInstruction },
            { role: "user", content: prompt.userPrompt },
          ],
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await safeReadText(response);
        throw normalizeHttpError(this.id, this.displayName, response.status, errorText);
      }

      const data = (await response.json()) as GroqChatResponse;
      const content = data.choices?.[0]?.message?.content;
      if (typeof content !== "string") {
        throw new ProviderError({
          message: "Groq chat response missing message content",
          code: "invalid_response",
          providerId: this.id,
          retryable: true,
          userMessage: "Groq returned an unexpected text response.",
        });
      }

      return {
        text: cleanModelOutputText(content),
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

async function safeReadText(response: Response): Promise<string> {
  try {
    return (await response.text()).slice(0, 200);
  } catch {
    return "";
  }
}
