import {
  ExplainService,
  MAX_SAMJHAO_FOLLOWUP_TURNS,
  MAX_SAMJHAO_TEXT_CHARS,
  ProviderError,
  type AppSettings,
  type ExplainLevel,
  type ExplainProvider,
  type ExplainTurn,
} from "@flow/core";
import type {
  SamjhaoStreamChunkEvent,
  SamjhaoViewState,
} from "../shared/ipc.js";
import type { SelectionReadResult } from "./selection-reader.js";

export interface ScreenRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

/**
 * Pure positioning helper: places the Samjhao floating card near the selection/cursor,
 * flips cleanly above the anchor if placing below would overflow the bottom of the display,
 * and clamps horizontally & vertically inside the active workArea.
 */
export function computeSamjhaoBounds(params: {
  anchor: ScreenPoint;
  workArea: ScreenRect;
  cardWidth: number;
  cardHeight: number;
}): ScreenRect {
  const { anchor, workArea, cardWidth, cardHeight } = params;
  const edgePad = 12;

  const minX = workArea.x + edgePad;
  const maxX = Math.max(minX, workArea.x + workArea.width - cardWidth - edgePad);
  const clampedX = Math.round(Math.min(maxX, Math.max(minX, anchor.x + 14)));

  const minY = workArea.y + edgePad;
  const maxY = Math.max(minY, workArea.y + workArea.height - cardHeight - edgePad);

  const belowY = anchor.y + 20;
  const wouldOverflowBottom = belowY + cardHeight > workArea.y + workArea.height - edgePad;
  const preferredY = wouldOverflowBottom ? anchor.y - cardHeight - 16 : belowY;
  const clampedY = Math.round(Math.min(maxY, Math.max(minY, preferredY)));

  return {
    x: clampedX,
    y: clampedY,
    width: cardWidth,
    height: cardHeight,
  };
}

export interface SamjhaoWindowHost {
  showAtAnchor(anchor: ScreenPoint): void;
  hide(): void;
  isVisible(): boolean;
  setContentHeight?(heightPx: number): void;
  moveBy?(dx: number, dy: number): void;
  sendState(state: SamjhaoViewState): void;
  sendChunk(chunk: SamjhaoStreamChunkEvent): void;
  registerEscShortcut?(onEsc: () => void): void;
  unregisterEscShortcut?(): void;
}

type SamjhaoSettingsSlice = Pick<
  AppSettings,
  | "samjhaoEnabled"
  | "samjhaoHotkey"
  | "samjhaoLevel"
  | "samjhaoOutputLanguage"
  | "outputLanguage"
  | "theme"
  | "fontStyle"
  | "accentColor"
  | "lowPowerVisuals"
>;

export interface SamjhaoControllerDeps {
  initialSettings: SamjhaoSettingsSlice;
  host: SamjhaoWindowHost;
  getProviders: () => readonly ExplainProvider[];
  explainService?: ExplainService;
  onCardStateBroadcast?: (state: SamjhaoViewState) => void;
  onCardChunkBroadcast?: (chunk: SamjhaoStreamChunkEvent) => void;
  durations?: {
    emptyMs?: number;
    blockedMs?: number;
    inactivityMs?: number;
  };
}

/**
 * Coordinates the non-focusing Samjhao card window, streaming LLM responses,
 * request cancellation, temporary memory cleanup, and auto-hide timers.
 */
export class SamjhaoController {
  private readonly explainService: ExplainService;
  private readonly durations: {
    emptyMs: number;
    blockedMs: number;
    inactivityMs: number;
  };
  private settings: SamjhaoSettingsSlice;
  private state: SamjhaoViewState;
  private activeAbort: AbortController | null = null;
  private autoHideTimer: ReturnType<typeof setTimeout> | null = null;
  private interactionPaused = false;
  private isReadingSelection = false;
  private lastAnchor: ScreenPoint = { x: 400, y: 300 };
  private lastSourceText = "";
  private lastTruncated = false;
  private lastTruncationNotice: string | undefined;
  private lastFollowUpQuestion: string | undefined;
  private seq = 0;

  constructor(private readonly deps: SamjhaoControllerDeps) {
    this.settings = { ...deps.initialSettings };
    this.explainService = deps.explainService ?? new ExplainService();
    this.durations = {
      emptyMs: deps.durations?.emptyMs ?? 2000,
      blockedMs: deps.durations?.blockedMs ?? 2600,
      inactivityMs: deps.durations?.inactivityMs ?? 60_000,
    };

    this.state = this.createBaseState("idle");
  }

  private resolveOutputLanguage(): string {
    return this.settings.samjhaoOutputLanguage === "follow"
      ? this.settings.outputLanguage
      : this.settings.samjhaoOutputLanguage;
  }

  private createBaseState(
    status: SamjhaoViewState["status"],
    overrides: Partial<SamjhaoViewState> = {}
  ): SamjhaoViewState {
    return {
      requestId: `samjhao-${++this.seq}`,
      status,
      level: this.settings.samjhaoLevel,
      outputLanguage: this.resolveOutputLanguage(),
      truncated: false,
      answer: "",
      turns: [],
      cached: false,
      theme: this.settings.theme,
      fontStyle: this.settings.fontStyle,
      accentColor: this.settings.accentColor,
      lowPowerVisuals: this.settings.lowPowerVisuals,
      samjhaoHotkey: this.settings.samjhaoHotkey,
      ...overrides,
    };
  }

  private emitState(next: SamjhaoViewState): void {
    this.state = next;
    this.deps.host.sendState(next);
    this.deps.onCardStateBroadcast?.(next);
  }

  private clearTimers(): void {
    if (this.autoHideTimer) {
      clearTimeout(this.autoHideTimer);
      this.autoHideTimer = null;
    }
  }

  private scheduleAutoHide(ms: number): void {
    this.clearTimers();
    if (this.interactionPaused || this.state.voiceRecording) {
      return;
    }
    this.autoHideTimer = setTimeout(() => {
      this.autoHideTimer = null;
      this.close();
    }, ms);
  }

  private cancelInFlight(): void {
    if (this.activeAbort) {
      this.activeAbort.abort();
      this.activeAbort = null;
    }
  }

  getState(): SamjhaoViewState {
    return this.state;
  }

  isCardOpen(): boolean {
    return this.deps.host.isVisible() && this.state.status !== "idle";
  }

  syncSettings(settings: SamjhaoSettingsSlice): void {
    this.settings = { ...settings };
    if (this.state.status === "idle") {
      this.state = {
        ...this.state,
        level: settings.samjhaoLevel,
        outputLanguage: this.resolveOutputLanguage(),
        theme: settings.theme,
        fontStyle: settings.fontStyle,
        accentColor: settings.accentColor,
        lowPowerVisuals: settings.lowPowerVisuals,
        samjhaoHotkey: settings.samjhaoHotkey,
      };
      return;
    }

    this.emitState({
      ...this.state,
      outputLanguage: this.resolveOutputLanguage(),
      theme: settings.theme,
      fontStyle: settings.fontStyle,
      accentColor: settings.accentColor,
      lowPowerVisuals: settings.lowPowerVisuals,
      samjhaoHotkey: settings.samjhaoHotkey,
    });
  }

  setInteractionPause(paused: boolean): void {
    this.interactionPaused = paused;
    if (paused) {
      this.clearTimers();
      return;
    }
    if (this.state.status === "done" || this.state.status === "error") {
      this.scheduleAutoHide(this.durations.inactivityMs);
    } else if (this.state.status === "empty") {
      this.scheduleAutoHide(this.durations.emptyMs);
    } else if (this.state.status === "blocked") {
      this.scheduleAutoHide(this.durations.blockedMs);
    }
  }

  setVoiceRecording(recording: boolean): void {
    this.emitState({ ...this.state, voiceRecording: recording });
    if (recording) {
      this.clearTimers();
    } else if (this.state.status === "done" || this.state.status === "error") {
      this.scheduleAutoHide(this.durations.inactivityMs);
    }
  }

  async handleHotkeyTrigger(params: {
    anchor: ScreenPoint;
    readSelection: () => Promise<SelectionReadResult>;
  }): Promise<void> {
    if (!this.settings.samjhaoEnabled) return;
    if (this.isReadingSelection) return;

    // Pressing the Samjhao hotkey while the card is already visible closes it cleanly
    if (this.isCardOpen()) {
      this.close();
      return;
    }

    this.lastAnchor = params.anchor;
    this.cancelInFlight();
    this.clearTimers();

    this.isReadingSelection = true;
    let selection: SelectionReadResult;
    try {
      selection = await params.readSelection();
    } finally {
      this.isReadingSelection = false;
    }

    if (selection.status === "empty") {
      this.lastSourceText = "";
      const next = this.createBaseState("empty", {
        errorMessage: selection.message,
      });
      this.deps.host.showAtAnchor(params.anchor);
      this.deps.host.registerEscShortcut?.(() => this.close());
      this.emitState(next);
      this.scheduleAutoHide(this.durations.emptyMs);
      return;
    }

    if (selection.status === "blocked") {
      this.lastSourceText = "";
      const next = this.createBaseState("blocked", {
        errorMessage: selection.message,
      });
      this.deps.host.showAtAnchor(params.anchor);
      this.deps.host.registerEscShortcut?.(() => this.close());
      this.emitState(next);
      this.scheduleAutoHide(this.durations.blockedMs);
      return;
    }

    if (selection.status === "error") {
      this.lastSourceText = "";
      const next = this.createBaseState("error", {
        errorMessage: selection.message,
      });
      this.deps.host.showAtAnchor(params.anchor);
      this.deps.host.registerEscShortcut?.(() => this.close());
      this.emitState(next);
      this.scheduleAutoHide(this.durations.inactivityMs);
      return;
    }

    this.lastSourceText = selection.text;
    this.lastTruncated = selection.truncated;
    this.lastTruncationNotice = selection.notice;
    this.lastFollowUpQuestion = undefined;

    this.deps.host.showAtAnchor(params.anchor);
    this.deps.host.registerEscShortcut?.(() => this.close());

    await this.runExplainStream({
      level: this.settings.samjhaoLevel,
      turns: [],
    });
  }

  /**
   * Explains supplied text directly (e.g., from the in-app Samjhao playground tab) without
   * popping up the external overlay window, updating shared controller state.
   */
  async explainInAppText(text: string, level?: ExplainLevel): Promise<SamjhaoViewState> {
    this.cancelInFlight();
    this.clearTimers();

    const trimmed = text.trim();
    if (!trimmed) {
      const next = this.createBaseState("empty", {
        errorMessage: "Pehle text likho ya paste karo",
      });
      this.emitState(next);
      return next;
    }

    const chosenLevel = level ?? this.settings.samjhaoLevel;
    this.lastTruncated = trimmed.length > MAX_SAMJHAO_TEXT_CHARS;
    this.lastSourceText = this.lastTruncated
      ? trimmed.slice(0, MAX_SAMJHAO_TEXT_CHARS)
      : trimmed;
    this.lastTruncationNotice = this.lastTruncated
      ? "text lamba tha, pehle hisse ko samjhaya"
      : undefined;
    this.lastFollowUpQuestion = undefined;

    await this.runExplainStream({
      level: chosenLevel,
      turns: [],
    });
    return this.state;
  }

  async setLevel(level: ExplainLevel): Promise<void> {
    if (!this.lastSourceText) return;
    this.cancelInFlight();
    this.lastFollowUpQuestion = undefined;
    await this.runExplainStream({
      level,
      turns: [],
    });
  }

  async followUp(question: string): Promise<void> {
    const trimmed = question.trim();
    if (!this.lastSourceText || !trimmed) return;
    this.cancelInFlight();
    this.lastFollowUpQuestion = trimmed;
    const priorTurns = this.state.turns.slice(-MAX_SAMJHAO_FOLLOWUP_TURNS);
    await this.runExplainStream({
      level: this.state.level,
      followUp: trimmed,
      turns: priorTurns,
    });
  }

  async retry(): Promise<void> {
    if (!this.lastSourceText) return;
    this.cancelInFlight();
    await this.runExplainStream({
      level: this.state.level,
      ...(this.lastFollowUpQuestion ? { followUp: this.lastFollowUpQuestion } : {}),
      turns: this.lastFollowUpQuestion
        ? this.state.turns.slice(-MAX_SAMJHAO_FOLLOWUP_TURNS)
        : [],
    });
  }

  private async runExplainStream(params: {
    level: ExplainLevel;
    followUp?: string;
    turns: readonly ExplainTurn[];
  }): Promise<void> {
    const abort = new AbortController();
    this.activeAbort = abort;
    this.clearTimers();

    const startState = this.createBaseState("streaming", {
      level: params.level,
      truncated: this.lastTruncated,
      truncationNotice: this.lastTruncationNotice,
      turns: params.turns,
      answer: "",
      voiceRecording: false,
    });
    const activeRequestId = startState.requestId;
    this.emitState(startState);

    try {
      const result = await this.explainService.explain(
        {
          text: this.lastSourceText,
          level: params.level,
          outputLanguage: this.resolveOutputLanguage(),
          ...(params.followUp ? { followUp: params.followUp } : {}),
          history: params.turns,
          signal: abort.signal,
        },
        this.deps.getProviders(),
        (chunk) => {
          if (abort.signal.aborted || this.state.requestId !== activeRequestId) {
            return;
          }
          const chunkEvent: SamjhaoStreamChunkEvent = {
            requestId: activeRequestId,
            delta: chunk.delta,
            accumulated: chunk.accumulated,
            done: chunk.done,
          };
          this.deps.host.sendChunk(chunkEvent);
          this.deps.onCardChunkBroadcast?.(chunkEvent);
        }
      );

      if (abort.signal.aborted || this.state.requestId !== activeRequestId) {
        return;
      }

      const nextTurns = params.followUp
        ? [...params.turns, { question: params.followUp, answer: result.text }].slice(
            -MAX_SAMJHAO_FOLLOWUP_TURNS
          )
        : [{ answer: result.text }];

      this.emitState({
        ...this.state,
        status: "done",
        level: params.level,
        answer: result.text,
        turns: nextTurns,
        providerName: result.providerName,
        fallbackNotice: result.fallbackNotice,
        cached: result.cached,
        voiceRecording: false,
      });

      if (this.deps.host.isVisible()) {
        this.scheduleAutoHide(this.durations.inactivityMs);
      }
    } catch (error) {
      if (abort.signal.aborted || this.state.requestId !== activeRequestId) {
        return;
      }

      const userMessage =
        error instanceof ProviderError
          ? error.userMessage
          : "Could not explain right now. Check connection or API keys and retry.";

      this.emitState({
        ...this.state,
        status: "error",
        errorMessage: userMessage,
        voiceRecording: false,
      });

      if (this.deps.host.isVisible()) {
        this.scheduleAutoHide(this.durations.inactivityMs);
      }
    } finally {
      if (this.activeAbort === abort) {
        this.activeAbort = null;
      }
    }
  }

  close(): void {
    this.cancelInFlight();
    this.clearTimers();
    this.interactionPaused = false;
    // Wipe temporary selected text from memory on close
    this.lastSourceText = "";
    this.lastFollowUpQuestion = undefined;
    this.lastTruncated = false;
    this.lastTruncationNotice = undefined;
    this.deps.host.unregisterEscShortcut?.();
    this.deps.host.hide();
    this.emitState(this.createBaseState("idle"));
  }

  repositionIfMoved(): ScreenPoint {
    return this.lastAnchor;
  }

  dispose(): void {
    this.close();
  }
}
