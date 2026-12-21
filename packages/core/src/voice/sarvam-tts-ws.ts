import { resolveSarvamTtsLanguageCode } from "./sarvam-tts.js";

const SARVAM_TTS_WS_URL =
  "wss://api.sarvam.ai/text-to-speech/ws?model=bulbul:v4-flash&send_completion_event=true";
const SARVAM_CLONE_WS_URL =
  "wss://api.sarvam.ai/voices/clone/ws?send_completion_event=true";

function decodeBase64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export interface WebSocketLike {
  readonly readyState: number;
  onopen: ((ev: unknown) => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onerror: ((ev: unknown) => void) | null;
  onclose: ((ev: unknown) => void) | null;
  send(data: string): void;
  close(): void;
}

export interface SarvamStreamingTtsOptions {
  apiKey: string;
  wsUrl?: string;
  createWebSocket?: (url: string, protocols: string[]) => WebSocketLike;
  chunkTimeoutMs?: number;
}

interface PendingStreamRequest {
  onChunk: (audioBytes: Uint8Array, isFirstChunk: boolean) => void;
  resolve: (gotAudio: boolean) => void;
  reject: (err: Error) => void;
  gotAudio: boolean;
  carryByte: number | null;
  timer: ReturnType<typeof setTimeout>;
}

const STREAM_SAMPLE_RATE = 22_050;

/**
 * Persistent warm WebSocket client for Sarvam Bulbul streaming TTS.
 * Delivers incremental audio chunks in ~250-450 ms TTFB instead of waiting for full WAV synthesis.
 */
export class SarvamStreamingTtsClient {
  private readonly apiKey: string;
  private readonly wsUrl: string;
  private readonly createWs: (url: string, protocols: string[]) => WebSocketLike;
  private readonly chunkTimeoutMs: number;

  private ws: WebSocketLike | null = null;
  private openPromise: Promise<void> | null = null;
  private configuredKey = "";
  private activeVoiceId: string | undefined;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private activeRequest: PendingStreamRequest | null = null;
  private chain: Promise<void> = Promise.resolve();
  private disposed = false;

  constructor(options: SarvamStreamingTtsOptions) {
    this.apiKey = options.apiKey.trim();
    this.wsUrl = options.wsUrl ?? SARVAM_TTS_WS_URL;
    this.createWs =
      options.createWebSocket ??
      ((url, protocols) => new WebSocket(url, protocols) as unknown as WebSocketLike);
    this.chunkTimeoutMs = options.chunkTimeoutMs ?? 5_500;
  }

  supportsLanguage(targetLanguage: string): boolean {
    return Boolean(resolveSarvamTtsLanguageCode(targetLanguage));
  }

  /**
   * Pre-warms the WebSocket connection when a voice meeting starts so the first sentence
   * avoids TCP/TLS handshake latency.
   */
  prewarm(targetLanguage: string, speaker: string): void {
    const langCode = resolveSarvamTtsLanguageCode(targetLanguage);
    if (!langCode || !this.apiKey || this.disposed) return;
    void this.ensureConnectedAndConfigured(langCode, speaker).catch(() => undefined);
  }

  /**
   * Streams synthesized audio chunks cleanly for one utterance in strict FIFO socket order.
   * When `voiceId` is passed, uses Sarvam's persistent cloned-voice WebSocket (`/voices/clone/ws`);
   * otherwise streams fast neutral Bulbul voices (`/text-to-speech/ws`).
   * Resolves `true` if at least one audio chunk arrived, `false` if unavailable (caller falls back to REST).
   */
  stream(params: {
    text: string;
    targetLanguage: string;
    speaker: string;
    voiceId?: string;
    pace?: number;
    onChunk: (audioBytes: Uint8Array, isFirstChunk: boolean) => void;
  }): Promise<boolean> {
    if (this.disposed || !this.apiKey) {
      return Promise.resolve(false);
    }
    const langCode = resolveSarvamTtsLanguageCode(params.targetLanguage);
    const trimmed = params.text.trim().slice(0, 2400);
    if (!langCode || !trimmed) {
      return Promise.resolve(false);
    }

    return new Promise<boolean>((resolveOuter) => {
      this.chain = this.chain
        .then(async () => {
          if (this.disposed) {
            resolveOuter(false);
            return;
          }
          try {
            await this.ensureConnectedAndConfigured(
              langCode,
              params.speaker,
              params.pace ?? 1.05,
              params.voiceId
            );
            const ok = await this.sendAndAwaitCompletion(trimmed, params.onChunk);
            resolveOuter(ok);
          } catch {
            this.resetSocket();
            resolveOuter(false);
          }
        })
        .catch(() => resolveOuter(false));
    });
  }

  private async ensureConnectedAndConfigured(
    langCode: string,
    speaker: string,
    pace = 1.05,
    voiceId?: string
  ): Promise<void> {
    const cleanVoiceId = voiceId?.trim() || undefined;
    // Switch sockets cleanly if moving between neutral Bulbul WS and cloned-voice WS
    if (this.ws && this.activeVoiceId !== cleanVoiceId) {
      this.resetSocket();
    }

    if (this.ws && this.ws.readyState === 1) {
      const configKey = cleanVoiceId
        ? `clone|${cleanVoiceId}|${langCode}`
        : `std|${langCode}|${speaker}|${pace.toFixed(2)}`;
      if (this.configuredKey !== configKey) {
        if (cleanVoiceId) {
          this.ws.send(
            JSON.stringify({
              type: "config",
              data: {
                voice_id: cleanVoiceId,
                target_language_code: langCode,
                speech_sample_rate: STREAM_SAMPLE_RATE,
                audio_codec: "linear16",
              },
            })
          );
        } else {
          this.ws.send(
            JSON.stringify({
              type: "config",
              data: {
                target_language_code: langCode,
                speaker,
                output_audio_codec: "linear16",
                speech_sample_rate: STREAM_SAMPLE_RATE,
                pace: Math.min(1.5, Math.max(0.7, pace)),
              },
            })
          );
        }
        this.configuredKey = configKey;
      }
      return;
    }

    if (!this.openPromise) {
      this.activeVoiceId = cleanVoiceId;
      const targetUrl = cleanVoiceId ? SARVAM_CLONE_WS_URL : this.wsUrl;
      this.openPromise = new Promise<void>((resolve, reject) => {
        const socket = this.createWs(targetUrl, [
          `api-subscription-key.${this.apiKey}`,
        ]);
        this.ws = socket;
        this.configuredKey = "";

        const timeout = setTimeout(() => {
          this.resetSocket();
          reject(new Error("WebSocket connect timeout"));
        }, 4_000);

        socket.onopen = () => {
          clearTimeout(timeout);
          this.openPromise = null;
          this.startKeepalive();
          resolve();
        };

        socket.onmessage = (ev) => {
          this.handleMessage(ev.data);
        };

        socket.onerror = () => {
          clearTimeout(timeout);
          this.openPromise = null;
          const pending = this.activeRequest;
          this.activeRequest = null;
          if (pending) {
            clearTimeout(pending.timer);
            pending.resolve(pending.gotAudio);
          }
          reject(new Error("WebSocket error"));
        };

        socket.onclose = () => {
          clearTimeout(timeout);
          this.openPromise = null;
          this.stopKeepalive();
          const pending = this.activeRequest;
          this.activeRequest = null;
          if (pending) {
            clearTimeout(pending.timer);
            pending.resolve(pending.gotAudio);
          }
        };
      });
    }

    await this.openPromise;
    await this.ensureConnectedAndConfigured(langCode, speaker, pace, cleanVoiceId);
  }

  private sendAndAwaitCompletion(
    text: string,
    onChunk: (wavBytes: Uint8Array, isFirstChunk: boolean) => void
  ): Promise<boolean> {
    if (!this.ws || this.ws.readyState !== 1) {
      return Promise.resolve(false);
    }

    return new Promise<boolean>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.activeRequest?.timer === timer) {
          const got = this.activeRequest.gotAudio;
          this.activeRequest = null;
          resolve(got);
        }
      }, this.chunkTimeoutMs);

      this.activeRequest = {
        onChunk,
        resolve,
        reject,
        gotAudio: false,
        carryByte: null,
        timer,
      };

      try {
        this.ws!.send(JSON.stringify({ type: "text", data: { text } }));
        this.ws!.send(JSON.stringify({ type: "flush" }));
      } catch (err) {
        clearTimeout(timer);
        this.activeRequest = null;
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }

  private handleMessage(rawData: unknown): void {
    if (typeof rawData !== "string") return;
    let parsed: { type?: string; data?: { audio?: string; event_type?: string } };
    try {
      parsed = JSON.parse(rawData) as typeof parsed;
    } catch {
      return;
    }

    const req = this.activeRequest;
    if (!req) return;

    if (parsed.type === "audio" && typeof parsed.data?.audio === "string" && parsed.data.audio) {
      try {
        const rawBytes = decodeBase64ToBytes(parsed.data.audio);
        if (rawBytes.byteLength > 0) {
          const isRiffWav =
            rawBytes.byteLength >= 4 &&
            rawBytes[0] === 0x52 &&
            rawBytes[1] === 0x49 &&
            rawBytes[2] === 0x46 &&
            rawBytes[3] === 0x46;

          let emitBytes: Uint8Array;
          if (isRiffWav) {
            emitBytes = rawBytes;
          } else {
            // Preserve 16-bit LE sample alignment across arbitrary chunk boundaries
            let combined = rawBytes;
            if (req.carryByte !== null) {
              combined = new Uint8Array(rawBytes.byteLength + 1);
              combined[0] = req.carryByte;
              combined.set(rawBytes, 1);
              req.carryByte = null;
            }
            if (combined.byteLength % 2 === 1) {
              req.carryByte = combined[combined.byteLength - 1] ?? null;
              emitBytes = combined.subarray(0, combined.byteLength - 1);
            } else {
              emitBytes = combined;
            }
          }

          if (emitBytes.byteLength > 0) {
            const isFirst = !req.gotAudio;
            req.gotAudio = true;
            // Refresh per-chunk idle timeout as long as audio keeps flowing
            clearTimeout(req.timer);
            req.timer = setTimeout(() => {
              if (this.activeRequest === req) {
                this.activeRequest = null;
                req.resolve(req.gotAudio);
              }
            }, this.chunkTimeoutMs);
            req.onChunk(emitBytes, isFirst);
          }
        }
      } catch {
        // Ignore malformed single frame cleanly
      }
      return;
    }

    const eventType = parsed.data?.event_type;
    if (
      parsed.type === "event" &&
      (eventType === "final" || eventType === "completion")
    ) {
      clearTimeout(req.timer);
      this.activeRequest = null;
      req.resolve(req.gotAudio);
    } else if (parsed.type === "error") {
      clearTimeout(req.timer);
      this.activeRequest = null;
      const got = req.gotAudio;
      this.resetSocket();
      req.resolve(got);
    }
  }

  private startKeepalive(): void {
    this.stopKeepalive();
    this.pingTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === 1) {
        try {
          this.ws.send(JSON.stringify({ type: "ping" }));
        } catch {
          // Ignore keepalive failure; next send reconnects cleanly
        }
      }
    }, 25_000);
    if (typeof this.pingTimer === "object" && "unref" in this.pingTimer) {
      (this.pingTimer as { unref?: () => void }).unref?.();
    }
  }

  private stopKeepalive(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private resetSocket(): void {
    this.stopKeepalive();
    this.openPromise = null;
    this.configuredKey = "";
    this.activeVoiceId = undefined;
    if (this.activeRequest) {
      clearTimeout(this.activeRequest.timer);
      const pending = this.activeRequest;
      this.activeRequest = null;
      pending.resolve(pending.gotAudio);
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore close error
      }
      this.ws = null;
    }
  }

  dispose(): void {
    this.disposed = true;
    this.resetSocket();
  }
}
