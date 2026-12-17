import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_APP_SETTINGS,
  ProviderError,
  type ExplainProvider,
} from "@flow/core";
import {
  SamjhaoController,
  computeSamjhaoBounds,
  type SamjhaoWindowHost,
} from "../src/main/samjhao-controller.js";
import type { SamjhaoStreamChunkEvent, SamjhaoViewState } from "../src/shared/ipc.js";

function createFakeHost(): SamjhaoWindowHost & {
  visible: boolean;
  states: SamjhaoViewState[];
  chunks: SamjhaoStreamChunkEvent[];
  escRegistered: boolean;
  triggerEsc: () => void;
} {
  let visible = false;
  let escFn: (() => void) | null = null;
  const states: SamjhaoViewState[] = [];
  const chunks: SamjhaoStreamChunkEvent[] = [];

  return {
    get visible() {
      return visible;
    },
    states,
    chunks,
    get escRegistered() {
      return Boolean(escFn);
    },
    triggerEsc: () => escFn?.(),
    showAtAnchor: () => {
      visible = true;
    },
    hide: () => {
      visible = false;
    },
    isVisible: () => visible,
    sendState: (state) => {
      states.push(state);
    },
    sendChunk: (chunk) => {
      chunks.push(chunk);
    },
    registerEscShortcut: (onEsc) => {
      escFn = onEsc;
    },
    unregisterEscShortcut: () => {
      escFn = null;
    },
  };
}

describe("Samjhao bounds positioning", () => {
  it("positions card cleanly below cursor and flips above when bottom would overflow", () => {
    const workArea = { x: 0, y: 0, width: 1920, height: 1040 };

    const normal = computeSamjhaoBounds({
      anchor: { x: 300, y: 200 },
      workArea,
      cardWidth: 380,
      cardHeight: 280,
    });
    expect(normal).toEqual({ x: 314, y: 220, width: 380, height: 280 });

    const bottomEdge = computeSamjhaoBounds({
      anchor: { x: 1700, y: 950 },
      workArea,
      cardWidth: 380,
      cardHeight: 280,
    });
    // Flipped above (950 - 280 - 16 = 654) and clamped horizontally inside 1920 - 380 - 12 = 1528
    expect(bottomEdge).toEqual({ x: 1528, y: 654, width: 380, height: 280 });
  });
});

describe("SamjhaoController", () => {
  it("streams explanations, caches levels, supports follow-up turns, and closes cleanly on Esc or repeat hotkey", async () => {
    const host = createFakeHost();
    const provider: ExplainProvider = {
      id: "gemini",
      displayName: "Google Gemini",
      async explainStream(req, onDelta) {
        const text = req.followUp
          ? `FollowUp(${req.followUp})`
          : `Explanation(${req.level})`;
        onDelta(text, text);
        return {
          text,
          providerId: "gemini",
          providerName: "Google Gemini",
          model: "gemini-3.5-flash-lite",
          latencyMs: 22,
        };
      },
    };

    const controller = new SamjhaoController({
      initialSettings: DEFAULT_APP_SETTINGS,
      host,
      getProviders: () => [provider],
      durations: { emptyMs: 50, blockedMs: 50, inactivityMs: 5000 },
    });

    await controller.handleHotkeyTrigger({
      anchor: { x: 100, y: 100 },
      readSelection: async () => ({
        status: "ok",
        text: "Tenant indemnifies landlord",
        truncated: false,
      }),
    });

    expect(host.visible).toBe(true);
    expect(host.escRegistered).toBe(true);
    expect(controller.getState().status).toBe("done");
    expect(controller.getState().answer).toBe("Explanation(hinglish)");

    // Switch level
    await controller.setLevel("simple-english");
    expect(controller.getState().level).toBe("simple-english");
    expect(controller.getState().answer).toBe("Explanation(simple-english)");

    // Voice follow-up turn
    await controller.followUp("example do");
    expect(controller.getState().turns).toHaveLength(2);
    expect(controller.getState().answer).toBe("FollowUp(example do)");

    // Triggering hotkey again closes the open card cleanly
    await controller.handleHotkeyTrigger({
      anchor: { x: 100, y: 100 },
      readSelection: async () => ({ status: "ok", text: "ignored", truncated: false }),
    });
    expect(host.visible).toBe(false);
    expect(host.escRegistered).toBe(false);
    expect(controller.getState().status).toBe("idle");
  });

  it("handles empty selection auto-hide, blocked apps, and provider errors cleanly", async () => {
    vi.useFakeTimers();
    const host = createFakeHost();
    const failingProvider: ExplainProvider = {
      id: "groq",
      displayName: "Groq LLM",
      async explainStream() {
        throw new ProviderError({
          message: "offline",
          code: "network",
          providerId: "groq",
          retryable: true,
          userMessage: "Check your internet connection.",
        });
      },
    };

    const controller = new SamjhaoController({
      initialSettings: DEFAULT_APP_SETTINGS,
      host,
      getProviders: () => [failingProvider],
      durations: { emptyMs: 200, blockedMs: 300, inactivityMs: 1000 },
    });

    await controller.handleHotkeyTrigger({
      anchor: { x: 50, y: 50 },
      readSelection: async () => ({ status: "empty", message: "Pehle text select karo" }),
    });
    expect(controller.getState().status).toBe("empty");
    expect(host.visible).toBe(true);

    vi.advanceTimersByTime(220);
    expect(host.visible).toBe(false);
    expect(controller.getState().status).toBe("idle");

    await controller.handleHotkeyTrigger({
      anchor: { x: 50, y: 50 },
      readSelection: async () => ({ status: "ok", text: "Arbitration", truncated: false }),
    });
    expect(controller.getState().status).toBe("error");
    expect(controller.getState().errorMessage).toBe("Check your internet connection.");

    // Esc closes error card cleanly
    host.triggerEsc();
    expect(host.visible).toBe(false);
    vi.useRealTimers();
  });

  it("pauses auto-hide during voice follow-up recording and supports in-app truncation notice", async () => {
    vi.useFakeTimers();
    const host = createFakeHost();
    const provider: ExplainProvider = {
      id: "gemini",
      displayName: "Google Gemini",
      async explainStream(req, onDelta) {
        const text = req.followUp ? `Reply:${req.followUp}` : "Matlab: Ok.";
        onDelta(text, text);
        return {
          text,
          providerId: "gemini",
          providerName: "Google Gemini",
          model: "gemini-2.5-flash-lite",
          latencyMs: 12,
        };
      },
    };

    const controller = new SamjhaoController({
      initialSettings: DEFAULT_APP_SETTINGS,
      host,
      getProviders: () => [provider],
      durations: { emptyMs: 100, blockedMs: 100, inactivityMs: 300 },
    });

    const longText = "word ".repeat(1400);
    const res = await controller.explainInAppText(longText);
    expect(res.status).toBe("done");
    expect(res.truncated).toBe(true);
    expect(res.truncationNotice).toContain("text lamba tha");

    await controller.handleHotkeyTrigger({
      anchor: { x: 100, y: 100 },
      readSelection: async () => ({
        status: "ok",
        text: "Legal indemnity clause",
        truncated: false,
      }),
    });

    controller.setVoiceRecording(true);
    vi.advanceTimersByTime(500);
    expect(host.visible).toBe(true);

    controller.setVoiceRecording(false);
    vi.advanceTimersByTime(350);
    expect(host.visible).toBe(false);
    vi.useRealTimers();
  });

  it("ignores concurrent hotkey triggers while selection reading is still running", async () => {
    const host = createFakeHost();
    let reads = 0;
    let releaseRead!: () => void;

    const controller = new SamjhaoController({
      initialSettings: DEFAULT_APP_SETTINGS,
      host,
      getProviders: () => [
        {
          id: "gemini",
          displayName: "Google Gemini",
          async explainStream(_req, onDelta) {
            onDelta("Ok", "Ok");
            return {
              text: "Ok",
              providerId: "gemini",
              providerName: "Google Gemini",
              model: "gemini-2.5-flash-lite",
              latencyMs: 5,
            };
          },
        },
      ],
    });

    const first = controller.handleHotkeyTrigger({
      anchor: { x: 10, y: 10 },
      readSelection: () => {
        reads += 1;
        return new Promise((resolve) => {
          releaseRead = () =>
            resolve({ status: "ok", text: "First selection", truncated: false });
        });
      },
    });

    // Second trigger arrives while first readSelection() is still waiting on clipboard
    await controller.handleHotkeyTrigger({
      anchor: { x: 20, y: 20 },
      readSelection: async () => {
        reads += 1;
        return { status: "ok", text: "Concurrent collision", truncated: false };
      },
    });

    expect(reads).toBe(1);
    releaseRead();
    await first;
    expect(controller.getState().answer).toBe("Ok");
  });
});
