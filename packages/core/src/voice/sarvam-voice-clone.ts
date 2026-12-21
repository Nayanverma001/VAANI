import { resolveSarvamTtsLanguageCode } from "./sarvam-tts.js";

const SARVAM_VOICES_CREATE_ENDPOINT = "https://api.sarvam.ai/voices/create";

export interface CreateSarvamVoiceResult {
  voiceId: string;
  name: string;
}

/**
 * One-time enrollment creating a reusable Sarvam persistent `voice_id` via `POST /voices/create`.
 * Never logs or exposes the API key; surfaces clear actionable errors when cloning isn't enabled.
 */
export async function createSarvamClonedVoice(params: {
  apiKey: string;
  wavBytes: Uint8Array;
  name: string;
  language?: string;
  endpoint?: string;
  fetchFn?: typeof fetch;
}): Promise<CreateSarvamVoiceResult> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) {
    throw new Error("Add your Sarvam API key in Settings first.");
  }
  if (!params.wavBytes || params.wavBytes.byteLength < 1600) {
    throw new Error("Record at least 8–10 seconds of clear speech first.");
  }

  const langCode = resolveSarvamTtsLanguageCode(params.language ?? "en") ?? "en-IN";
  const safeName = params.name.trim().slice(0, 60) || "vaani-my-voice";
  const fetchFn = params.fetchFn ?? fetch;

  const wavCopy = new ArrayBuffer(params.wavBytes.byteLength);
  new Uint8Array(wavCopy).set(params.wavBytes);

  const form = new FormData();
  form.append("file", new Blob([wavCopy], { type: "audio/wav" }), "enrollment.wav");
  form.append("name", safeName);
  form.append("language", langCode);
  form.append("remove_background_noise", "true");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  try {
    const res = await fetchFn(params.endpoint ?? SARVAM_VOICES_CREATE_ENDPOINT, {
      method: "POST",
      headers: {
        "api-subscription-key": apiKey,
      },
      body: form,
      signal: controller.signal,
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        throw new Error(
          "Voice cloning isn't enabled on this Sarvam API key yet — Vaani will keep using gender-matched voices."
        );
      }
      const text = await res.text().catch(() => "");
      throw new Error(
        `Could not create cloned voice (HTTP ${res.status})${text ? `: ${text.slice(0, 120)}` : ""}`
      );
    }

    const data = (await res.json()) as {
      voice_id?: string;
      id?: string;
      name?: string;
    };
    const voiceId = (data.voice_id ?? data.id ?? "").trim();
    if (!voiceId) {
      throw new Error("Sarvam did not return a voice_id.");
    }

    return {
      voiceId,
      name: data.name?.trim() || safeName,
    };
  } finally {
    clearTimeout(timer);
  }
}
