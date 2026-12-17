import { buildExplainPrompt } from "../prompts/explain-prompt.js";
import { runWithProviderFallback } from "../providers/fallback-runner.js";
import {
  GEMINI_INTERACTIONS_ENDPOINT,
  GEMINI_TEXT_MODEL,
} from "../providers/gemini-text.js";
import { GROQ_CHAT_ENDPOINT, GROQ_TEXT_MODEL } from "../providers/groq-text.js";
import { cleanModelOutputText } from "../providers/text-types.js";
import {
  ProviderError,
  normalizeFetchFailure,
  normalizeHttpError,
} from "../providers/types.js";
import {
  MAX_SAMJHAO_FOLLOWUP_TURNS,
  MAX_SAMJHAO_TEXT_CHARS,
  type ExplainChunk,
  type ExplainProvider,
  type ExplainProviderResult,
  type ExplainRequest,
  type ExplainResult,
} from "../types/explain.js";

const DEFAULT_CACHE_SIZE = 50;

/**
 * Stateful streaming filter that removes hidden `<think>...</think>` blocks
 * even when opening or closing tags split cleanly across arbitrary network chunks.
 */
export class ThinkTagStripper {
  private buffer = "";
  private insideThink = false;

  push(chunk: string): string {
    if (!chunk) return "";
    this.buffer += chunk;
    return this.drain(false);
  }

  flush(): string {
    return this.drain(true);
  }

  private drain(isEnd: boolean): string {
    let out = "";

    while (this.buffer.length > 0) {
      if (this.insideThink) {
        const closeMatch = /<\/think>/i.exec(this.buffer);
        if (closeMatch && closeMatch.index !== undefined) {
          this.buffer = this.buffer.slice(closeMatch.index + closeMatch[0].length);
          this.insideThink = false;
          // Trim leading whitespace/newlines right after closing </think> tag
          if (out.length === 0) {
            this.buffer = this.buffer.replace(/^\s+/, "");
          }
          continue;
        }
        // Keep trailing chars in case "</think>" is partially received across chunks
        if (!isEnd && this.buffer.length > 10) {
          this.buffer = this.buffer.slice(-10);
        } else if (isEnd) {
          this.buffer = "";
        }
        break;
      }

      const openMatch = /<think>/i.exec(this.buffer);
      if (openMatch && openMatch.index !== undefined) {
        out += this.buffer.slice(0, openMatch.index);
        this.buffer = this.buffer.slice(openMatch.index + openMatch[0].length);
        this.insideThink = true;
        continue;
      }

      if (!isEnd) {
        // Guard against a partial "<think>" prefix split at the tail of this chunk
        const lastLt = this.buffer.lastIndexOf("<");
        if (lastLt >= 0 && this.buffer.length - lastLt < 8) {
          out += this.buffer.slice(0, lastLt);
          this.buffer = this.buffer.slice(lastLt);
          break;
        }
      }

      out += this.buffer;
      this.buffer = "";
    }

    return out;
  }
}

export function stripThinkTags(text: string): string {
  const stripper = new ThinkTagStripper();
  return (stripper.push(text) + stripper.flush()).trim();
}

function hashCacheKey(raw: string): string {
  let hash1 = 2166136261;
  let hash2 = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    hash1 ^= code;
    hash1 = Math.imul(hash1, 16777619);
    hash2 ^= code + (i & 255);
    hash2 = Math.imul(hash2, 16777619);
  }
  return `${(hash1 >>> 0).toString(16)}_${(hash2 >>> 0).toString(16)}_${raw.length}`;
}

/**
 * Fixed-capacity in-memory LRU cache (default 50 entries) so repeated opens of
 * the same selection render instantly without persisting sensitive text to disk.
 */
export class InMemoryExplainCache {
  private readonly store = new Map<string, string>();

  constructor(private readonly maxEntries = DEFAULT_CACHE_SIZE) {}

  makeKey(text: string, level: string, outputLanguage: string): string {
    return hashCacheKey(`${text.trim()}\0${level}\0${outputLanguage}`);
  }

  get(key: string): string | undefined {
    const value = this.store.get(key);
    if (value === undefined) return undefined;
    // Promote to most-recently-used tail
    this.store.delete(key);
    this.store.set(key, value);
    return value;
  }

  set(key: string, value: string): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldest = this.store.keys().next().value;
      if (oldest !== undefined) {
        this.store.delete(oldest);
      }
    }
    this.store.set(key, value);
  }

  clear(): void {
    this.store.clear();
  }

  get size(): number {
    return this.store.size;
  }
}

async function consumeSseLines(
  response: Response,
  onDataPayload: (data: string) => void
): Promise<void> {
  const reader = response.body?.getReader();
  if (!reader) {
    const text = await response.text();
    for (const line of text.split(/\r?\n/)) {
      if (line.startsWith("data:")) {
        onDataPayload(line.slice(5).trim());
      }
    }
    return;
  }

  const decoder = new TextDecoder();
  let carry = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      carry += decoder.decode(value, { stream: true });
      const lines = carry.split(/\r?\n/);
      carry = lines.pop() ?? "";
      for (const line of lines) {
        if (line.startsWith("data:")) {
          onDataPayload(line.slice(5).trim());
        }
      }
    }
    carry += decoder.decode();
    if (carry.startsWith("data:")) {
      onDataPayload(carry.slice(5).trim());
    }
  } finally {
    reader.releaseLock();
  }
}

function linkAbortSignals(
  externalSignal: AbortSignal | undefined,
  timeoutMs: number
): { signal: AbortSignal; cleanup: () => void; wasCancelled: () => boolean } {
  const controller = new AbortController();
  let cancelledByCaller = false;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = (): void => {
    cancelledByCaller = true;
    controller.abort();
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      cancelledByCaller = true;
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    wasCancelled: () => cancelledByCaller,
    cleanup: () => {
      clearTimeout(timer);
      externalSignal?.removeEventListener("abort", onExternalAbort);
    },
  };
}

export interface GroqExplainProviderOptions {
  apiKey: string;
  endpoint?: string;
  model?: string;
  fetchFn?: typeof fetch;
}

interface GroqStreamChunk {
  choices?: Array<{
    delta?: { content?: string };
    message?: { content?: string };
  }>;
}

/**
 * Streaming Samjhao explain provider backed by Groq Chat Completions SSE (`stream: true`).
 */
export class GroqExplainProvider implements ExplainProvider {
  readonly id = "groq";
  readonly displayName = "Groq LLM";

  private readonly apiKey: string;
  private readonly endpoint: string;
  private readonly model: string;
  private readonly fetchFn: typeof fetch;

  constructor(options: GroqExplainProviderOptions) {
    this.apiKey = options.apiKey.trim();
    this.endpoint = options.endpoint ?? GROQ_CHAT_ENDPOINT;
    this.model = options.model ?? GROQ_TEXT_MODEL;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  async explainStream(
    request: ExplainRequest,
    onDelta: (delta: string, accumulated: string) => void
  ): Promise<ExplainProviderResult> {
    if (!this.apiKey) {
      throw new ProviderError({
        message: "Missing Groq API key",
        code: "missing_key",
        providerId: this.id,
        retryable: true,
        userMessage: "Add your Groq or Gemini API key in Settings to use Samjhao.",
      });
    }

    const prompt = buildExplainPrompt(request);
    const { signal, cleanup, wasCancelled } = linkAbortSignals(
      request.signal,
      request.timeoutMs ?? 14_000
    );
    const startedAt = Date.now();
    const stripper = new ThinkTagStripper();
    let accumulated = "";

    const emitClean = (rawPiece: string): void => {
      const cleanPiece = stripper.push(rawPiece);
      if (cleanPiece) {
        accumulated += cleanPiece;
        onDelta(cleanPiece, accumulated);
      }
    };

    try {
      const response = await this.fetchFn(this.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          reasoning_effort: "none",
          temperature: 0.25,
          stream: true,
          messages: [
            { role: "system", content: prompt.systemInstruction },
            { role: "user", content: prompt.userPrompt },
          ],
        }),
        signal,
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => "");
        throw normalizeHttpError(this.id, this.displayName, response.status, errorText);
      }

      const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
      if (contentType.includes("application/json")) {
        const data = (await response.json()) as GroqStreamChunk;
        const full = data.choices?.[0]?.message?.content ?? data.choices?.[0]?.delta?.content;
        if (typeof full === "string") {
          emitClean(full);
        }
      } else {
        await consumeSseLines(response, (dataLine) => {
          if (!dataLine || dataLine === "[DONE]") return;
          try {
            const parsed = JSON.parse(dataLine) as GroqStreamChunk;
            const piece =
              parsed.choices?.[0]?.delta?.content ??
              parsed.choices?.[0]?.message?.content;
            if (typeof piece === "string") {
              emitClean(piece);
            }
          } catch {
            // Skip malformed SSE keepalive frame
          }
        });
      }

      const tail = stripper.flush();
      if (tail) {
        accumulated += tail;
        onDelta(tail, accumulated);
      }

      const finalText = cleanModelOutputText(accumulated);
      if (!finalText) {
        throw new ProviderError({
          message: "Groq explain stream returned empty text",
          code: "invalid_response",
          providerId: this.id,
          retryable: true,
          userMessage: "Groq returned an empty explanation. Please retry.",
        });
      }

      return {
        text: finalText,
        providerId: this.id,
        providerName: this.displayName,
        model: this.model,
        latencyMs: Date.now() - startedAt,
      };
    } catch (error) {
      if (wasCancelled()) {
        throw new ProviderError({
          message: "Samjhao request cancelled",
          code: "timeout",
          providerId: this.id,
          retryable: false,
          userMessage: "Cancelled.",
        });
      }
      throw normalizeFetchFailure(this.id, this.displayName, error);
    } finally {
      cleanup();
    }
  }
}

export interface GeminiExplainProviderOptions {
  apiKey: string;
  endpoint?: string;
  model?: string;
  fetchFn?: typeof fetch;
}

interface GeminiSsePayload {
  event_type?: string;
  delta?: { type?: string; text?: string };
  step?: { type?: string; content?: Array<{ type?: string; text?: string }> };
  outputs?: Array<{ type?: string; text?: string }>;
  steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
  error?: { message?: string };
}

/**
 * Streaming Samjhao explain provider using Google Gemini Interactions API SSE (`stream: true`)
 * with automatic unary JSON fallback when responses are not chunked.
 */
export class GeminiExplainProvider implements ExplainProvider {
  readonly id = "gemini";
  readonly displayName = "Google Gemini";

  private readonly apiKey: string;
  private readonly endpoint: string;
  private readonly model: string;
  private readonly fetchFn: typeof fetch;

  constructor(options: GeminiExplainProviderOptions) {
    this.apiKey = options.apiKey.trim();
    this.endpoint = options.endpoint ?? GEMINI_INTERACTIONS_ENDPOINT;
    this.model = options.model ?? GEMINI_TEXT_MODEL;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  async explainStream(
    request: ExplainRequest,
    onDelta: (delta: string, accumulated: string) => void
  ): Promise<ExplainProviderResult> {
    if (!this.apiKey) {
      throw new ProviderError({
        message: "Missing Gemini API key",
        code: "missing_key",
        providerId: this.id,
        retryable: true,
        userMessage: "Add your Gemini or Groq API key in Settings to use Samjhao.",
      });
    }

    const prompt = buildExplainPrompt(request);
    const { signal, cleanup, wasCancelled } = linkAbortSignals(
      request.signal,
      request.timeoutMs ?? 16_000
    );
    const startedAt = Date.now();
    const stripper = new ThinkTagStripper();
    let accumulated = "";

    const emitClean = (rawPiece: string): void => {
      const cleanPiece = stripper.push(rawPiece);
      if (cleanPiece) {
        accumulated += cleanPiece;
        onDelta(cleanPiece, accumulated);
      }
    };

    try {
      const response = await this.fetchFn(this.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
          "x-goog-api-key": this.apiKey,
        },
        body: JSON.stringify({
          model: this.model,
          store: false,
          stream: true,
          system_instruction: prompt.systemInstruction,
          input: prompt.userPrompt,
          generation_config: {
            thinking_level: "minimal",
          },
        }),
        signal,
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => "");
        throw normalizeHttpError(this.id, this.displayName, response.status, errorText);
      }

      const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
      if (contentType.includes("application/json")) {
        const data = (await response.json()) as GeminiSsePayload;
        const unaryText = extractUnaryGeminiText(data);
        if (unaryText) emitClean(unaryText);
      } else {
        await consumeSseLines(response, (dataLine) => {
          if (!dataLine || dataLine === "[DONE]") return;
          try {
            const event = JSON.parse(dataLine) as GeminiSsePayload;
            if (event.error?.message) {
              throw new ProviderError({
                message: event.error.message,
                code: "provider_error",
                providerId: this.id,
                retryable: true,
                userMessage: "Gemini could not finish explaining this selection.",
              });
            }

            if (
              (event.event_type === "step.delta" || event.event_type === "content.delta") &&
              event.delta?.type === "text" &&
              typeof event.delta.text === "string"
            ) {
              emitClean(event.delta.text);
              return;
            }

            if (
              event.event_type === "step.start" &&
              event.step?.type !== "thought" &&
              Array.isArray(event.step?.content)
            ) {
              for (const item of event.step.content) {
                if (item.type === "text" && typeof item.text === "string") {
                  emitClean(item.text);
                }
              }
            }
          } catch (err) {
            if (err instanceof ProviderError) throw err;
          }
        });
      }

      const tail = stripper.flush();
      if (tail) {
        accumulated += tail;
        onDelta(tail, accumulated);
      }

      const finalText = cleanModelOutputText(accumulated);
      if (!finalText) {
        throw new ProviderError({
          message: "Gemini explain stream returned empty text",
          code: "invalid_response",
          providerId: this.id,
          retryable: true,
          userMessage: "Gemini returned an empty response. Please retry.",
        });
      }

      return {
        text: finalText,
        providerId: this.id,
        providerName: this.displayName,
        model: this.model,
        latencyMs: Date.now() - startedAt,
      };
    } catch (error) {
      if (wasCancelled()) {
        throw new ProviderError({
          message: "Samjhao request cancelled",
          code: "timeout",
          providerId: this.id,
          retryable: false,
          userMessage: "Cancelled.",
        });
      }
      throw normalizeFetchFailure(this.id, this.displayName, error);
    } finally {
      cleanup();
    }
  }
}

function extractUnaryGeminiText(data: GeminiSsePayload): string {
  if (Array.isArray(data.outputs)) {
    const parts = data.outputs
      .filter((item) => item.type !== "thought" && typeof item.text === "string")
      .map((item) => item.text as string);
    if (parts.length > 0) return parts.join("\n");
  }
  if (Array.isArray(data.steps)) {
    const parts: string[] = [];
    for (const step of data.steps) {
      if (step.type === "thought" || !Array.isArray(step.content)) continue;
      for (const item of step.content) {
        if (item.type !== "thought" && typeof item.text === "string") {
          parts.push(item.text);
        }
      }
    }
    if (parts.length > 0) return parts.join("\n");
  }
  return "";
}

/**
 * Coordinates streaming explanations across ordered providers with automatic fallback
 * and a 50-entry in-memory LRU cache (zero disk persistence or sensitive text logging).
 */
export class ExplainService {
  private readonly cache: InMemoryExplainCache;

  constructor(cache?: InMemoryExplainCache) {
    this.cache = cache ?? new InMemoryExplainCache(DEFAULT_CACHE_SIZE);
  }

  clearCache(): void {
    this.cache.clear();
  }

  get cacheSize(): number {
    return this.cache.size;
  }

  async explain(
    request: ExplainRequest,
    providers: readonly ExplainProvider[],
    onChunk?: (chunk: ExplainChunk) => void
  ): Promise<ExplainResult> {
    const trimmed = request.text.trim().slice(0, MAX_SAMJHAO_TEXT_CHARS);
    const outLang = request.outputLanguage?.trim() || "follow";
    const isFollowUp =
      Boolean(request.followUp?.trim()) || Boolean(request.history && request.history.length > 0);

    if (!trimmed) {
      throw new ProviderError({
        message: "Empty selection passed to ExplainService",
        code: "invalid_response",
        providerId: "none",
        retryable: false,
        userMessage: "Pehle text select karo",
      });
    }

    const cacheKey = this.cache.makeKey(trimmed, request.level, outLang);
    if (!isFollowUp) {
      const hit = this.cache.get(cacheKey);
      if (hit) {
        onChunk?.({
          delta: hit,
          accumulated: hit,
          done: true,
          cached: true,
        });
        return {
          text: hit,
          providerId: "cache",
          providerName: "Memory Cache",
          model: "lru-cache",
          latencyMs: 0,
          cached: true,
          usedFallback: false,
        };
      }
    }

    const scopedRequest: ExplainRequest = {
      ...request,
      text: trimmed,
      outputLanguage: outLang,
      history: request.history?.slice(-MAX_SAMJHAO_FOLLOWUP_TURNS),
    };

    const run = await runWithProviderFallback({
      orderedProviders: providers,
      execute: async (provider) => {
        return provider.explainStream(scopedRequest, (delta, accumulated) => {
          onChunk?.({
            delta,
            accumulated,
            done: false,
            providerId: provider.id,
          });
        });
      },
      missingKeyMessage:
        "No API key configured for Samjhao. Add a Gemini or Groq key in Settings -> Privacy and startup.",
      allFailedMessage:
        "Could not explain the selection right now. Check your connection or API keys and retry.",
      fallbackLabel: (firstName, reason, backupName) =>
        `${firstName} could not stream (${reason}). Explained with ${backupName}.`,
    });

    if (!isFollowUp) {
      this.cache.set(cacheKey, run.result.text);
    }

    onChunk?.({
      delta: "",
      accumulated: run.result.text,
      done: true,
      providerId: run.result.providerId,
      model: run.result.model,
      cached: false,
    });

    return {
      ...run.result,
      cached: false,
      usedFallback: run.usedFallback,
      fallbackNotice: run.fallbackNotice,
    };
  }
}
