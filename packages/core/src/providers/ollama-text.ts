import { stripThinkTags } from "../explain/explain-service.js";
import { buildTransformPrompt } from "../prompts/transform-prompt.js";
import {
  cleanModelOutputText,
  type TextTransformProvider,
  type TextTransformRequest,
  type TextTransformResult,
} from "./text-types.js";
import { ProviderError, normalizeFetchFailure, normalizeHttpError } from "./types.js";

export const DEFAULT_LOCAL_LLM_URL = "http://127.0.0.1:11434";
export const DEFAULT_LOCAL_LLM_MODEL = "qwen2.5:3b";

export interface OllamaTextProviderOptions {
  baseUrl?: string;
  model?: string;
  fetchFn?: typeof fetch;
}

interface OllamaChatResponse {
  message?: {
    content?: string;
  };
  response?: string;
}

/**
 * Zero-API-key offline LLM provider calling a local Ollama instance (`http://127.0.0.1:11434`).
 */
export class OllamaTextProvider implements TextTransformProvider {
  readonly id = "ollama";
  readonly displayName = "Ollama Local";

  private readonly baseUrl: string;
  private readonly model: string;
  private readonly fetchFn: typeof fetch;

  constructor(options: OllamaTextProviderOptions = {}) {
    this.baseUrl = (options.baseUrl?.trim() || DEFAULT_LOCAL_LLM_URL).replace(/\/+$/, "");
    this.model = options.model?.trim() || DEFAULT_LOCAL_LLM_MODEL;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  async transform(request: TextTransformRequest): Promise<TextTransformResult> {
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
    const timeoutMs = request.timeoutMs ?? 20_000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = Date.now();

    try {
      const response = await this.fetchFn(`${this.baseUrl}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: this.model,
          stream: false,
          options: {
            temperature: 0.2,
          },
          messages: [
            { role: "system", content: prompt.systemInstruction },
            { role: "user", content: prompt.userPrompt },
          ],
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => "");
        throw normalizeHttpError(
          this.id,
          this.displayName,
          response.status,
          errorText.slice(0, 180)
        );
      }

      const data = (await response.json()) as OllamaChatResponse;
      const content = data.message?.content ?? data.response;
      if (typeof content !== "string") {
        throw new ProviderError({
          message: "Ollama response missing message content",
          code: "invalid_response",
          providerId: this.id,
          retryable: true,
          userMessage: "Local Ollama returned an unexpected response.",
        });
      }

      return {
        text: cleanModelOutputText(stripThinkTags(content)),
        providerId: this.id,
        providerName: this.displayName,
        model: this.model,
        latencyMs: Date.now() - startedAt,
      };
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      throw normalizeFetchFailure(this.id, this.displayName, error);
    } finally {
      clearTimeout(timer);
    }
  }
}
