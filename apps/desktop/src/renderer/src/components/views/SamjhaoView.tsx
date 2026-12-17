import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Mic,
  RotateCcw,
  Send,
  Sparkles,
  Square,
} from "lucide-react";
import {
  MAX_SAMJHAO_TEXT_CHARS,
  type AppSettings,
  type ExplainLevel,
} from "@flow/core";
import {
  EXPLAIN_LEVEL_OPTIONS,
  SUPPORTED_SAMJHAO_HOTKEY_OPTIONS,
  type SamjhaoViewState,
} from "../../../../shared/ipc.js";
import { useSamjhaoVoiceFollowUp } from "../../hooks/useSamjhaoVoiceFollowUp.js";
import { SamjhaoExplanationView } from "../SamjhaoExplanationView.js";
import { SquishSwitch } from "../react-bits/SquishSwitch.js";
import { Button } from "../ui/button.js";
import { VaaniSelect } from "../ui/vaani-select.js";

interface SamjhaoViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>, feedback?: string) => Promise<void>;
}

const SAMJHAO_LANGUAGE_OPTIONS = [
  { value: "follow", label: "Follow dictation language" },
  { value: "en", label: "English / Hinglish" },
  { value: "hi", label: "Hindi (Devanagari / Hinglish)" },
  { value: "mr", label: "Marathi" },
  { value: "ta", label: "Tamil" },
  { value: "te", label: "Telugu" },
  { value: "bn", label: "Bengali" },
];

/**
 * Workspace view dedicated to Vaani Samjhao Mode — placed right below Studio in the sidebar.
 * Lets users configure Alt+Q / level defaults cleanly and test explanations directly inside the app.
 */
export function SamjhaoView({ settings, onUpdateSettings }: SamjhaoViewProps) {
  const [inputText, setInputText] = useState("");
  const [followUpText, setFollowUpText] = useState("");
  const [copied, setCopied] = useState(false);
  const [samjhaoState, setSamjhaoState] = useState<SamjhaoViewState | null>(null);
  const [streamAnswer, setStreamAnswer] = useState<{
    requestId: string;
    text: string;
  } | null>(null);
  const voice = useSamjhaoVoiceFollowUp(true);

  useEffect(() => {
    let active = true;

    void window.flowApi.getSamjhaoState().then((initial) => {
      if (active) setSamjhaoState(initial);
    });

    const unsubState = window.flowApi.onSamjhaoStateChanged((next) => {
      setSamjhaoState(next);
      setStreamAnswer((prev) => {
        if (!prev) return null;
        if (next.status === "idle" || next.requestId !== prev.requestId || next.status === "done") {
          return null;
        }
        return prev;
      });
    });

    const unsubChunk = window.flowApi.onSamjhaoChunk((chunk) => {
      setStreamAnswer({ requestId: chunk.requestId, text: chunk.accumulated });
    });

    return () => {
      active = false;
      unsubState();
      unsubChunk();
    };
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const activeAnswer =
    samjhaoState &&
    streamAnswer &&
    streamAnswer.requestId === samjhaoState.requestId
      ? streamAnswer.text
      : samjhaoState?.answer ?? "";

  const isBusy =
    samjhaoState?.status === "streaming" || samjhaoState?.status === "reading";

  const hasConflict =
    (settings.hotkey === "AnyAlt" || settings.hotkey === "LeftAlt") &&
    settings.samjhaoHotkey.startsWith("Alt+");

  async function handleExplainNow() {
    if (!inputText.trim()) return;
    await window.flowApi.explainSamjhaoText(inputText, settings.samjhaoLevel);
  }

  async function handleSwitchLevel(level: ExplainLevel) {
    await onUpdateSettings({ samjhaoLevel: level });
    if (
      samjhaoState &&
      (samjhaoState.status === "done" || samjhaoState.status === "error")
    ) {
      await window.flowApi.setSamjhaoLevel(level);
    } else if (inputText.trim()) {
      await window.flowApi.explainSamjhaoText(inputText, level);
    }
  }

  async function handleSendFollowUp() {
    const trimmed = followUpText.trim();
    if (!trimmed) return;
    setFollowUpText("");
    await window.flowApi.followUpSamjhaoText(trimmed);
  }

  async function handleCopy() {
    if (!activeAnswer.trim()) return;
    await navigator.clipboard.writeText(activeAnswer);
    setCopied(true);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-normal tracking-wider">Samjhao</h1>
          <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
            Select confusing text in any app and press{" "}
            <code className="font-mono-key rounded px-1.5 py-0.5" style={{ backgroundColor: "var(--surface-2)" }}>
              {settings.samjhaoHotkey}
            </code>{" "}
            for instant plain-language clarity
          </p>
        </div>

        <div
          className="vaani-glass flex items-center gap-3 rounded-xl border px-3.5 py-2 text-xs"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <span className="font-medium">
            {settings.samjhaoEnabled ? "Global hotkey active" : "Global hotkey paused"}
          </span>
          <SquishSwitch
            checked={settings.samjhaoEnabled}
            onChange={(checked) =>
              void onUpdateSettings(
                { samjhaoEnabled: checked },
                checked ? "Samjhao Mode enabled." : "Samjhao Mode paused."
              )
            }
            ariaLabel="Toggle Samjhao global hotkey"
          />
        </div>
      </div>

      {/* Controls Strip */}
      <section
        className="vaani-glass space-y-4 rounded-2xl border p-5"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <span className="block text-xs" style={{ color: "var(--muted)" }}>
              Samjhao shortcut
            </span>
            <VaaniSelect
              ariaLabel="Samjhao global shortcut"
              className="w-full"
              value={settings.samjhaoHotkey}
              onValueChange={(val) =>
                void onUpdateSettings({ samjhaoHotkey: val }, "Samjhao shortcut updated.")
              }
              options={SUPPORTED_SAMJHAO_HOTKEY_OPTIONS}
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs" style={{ color: "var(--muted)" }}>
              Explanation language
            </span>
            <VaaniSelect
              ariaLabel="Samjhao explanation language"
              className="w-full"
              value={settings.samjhaoOutputLanguage}
              onValueChange={(val) =>
                void onUpdateSettings({ samjhaoOutputLanguage: val })
              }
              options={SAMJHAO_LANGUAGE_OPTIONS}
            />
          </div>
        </div>

        {hasConflict && (
          <div
            className="flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
            style={{
              borderColor: "var(--danger)",
              backgroundColor: "var(--danger-soft)",
              color: "var(--text)",
            }}
          >
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              style={{ color: "var(--danger)" }}
            />
            <span>
              Your dictation hotkey uses <code className="font-mono-key">{settings.hotkey}</code>, which
              also listens to Left Alt. Switch Samjhao to{" "}
              <code className="font-mono-key">Ctrl+Shift+E</code> /{" "}
              <code className="font-mono-key">F7</code>, or set Dictation to{" "}
              <code className="font-mono-key">Right Alt</code>.
            </span>
          </div>
        )}

        <div className="space-y-1.5">
          <span className="block text-xs" style={{ color: "var(--muted)" }}>
            Explanation style
          </span>
          <div className="grid gap-2 sm:grid-cols-4">
            {EXPLAIN_LEVEL_OPTIONS.map((opt) => {
              const active = settings.samjhaoLevel === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void handleSwitchLevel(opt.id)}
                  className="vaani-btn-sheen cursor-pointer rounded-xl border p-2.5 text-left [transition:transform_160ms_ease,border-color_160ms_ease,background-color_160ms_ease] hover:-translate-y-0.5 hover:border-[var(--accent)]/70"
                  style={{
                    backgroundColor: active ? "var(--accent-soft)" : "var(--surface-2)",
                    borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                  }}
                >
                  <div className="text-xs font-medium">{opt.label}</div>
                  <div className="mt-0.5 text-[11px] leading-snug" style={{ color: "var(--muted)" }}>
                    {opt.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Live Playground */}
      <section
        className="vaani-glass space-y-4 rounded-2xl border p-5"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium">
            <Sparkles className="h-4 w-4" style={{ color: "var(--accent)" }} />
            <span>Try Samjhao here</span>
          </div>
          <span className="font-mono-key text-[11px]" style={{ color: "var(--muted)" }}>
            {inputText.length} / {MAX_SAMJHAO_TEXT_CHARS}
          </span>
        </div>

        <textarea
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          rows={4}
          placeholder="Paste koi bhi legal clause, error log, email, ya difficult paragraph..."
          className="w-full resize-none rounded-xl border p-3 text-sm outline-none [transition:border-color_150ms_ease] focus:border-[var(--accent)]"
          style={{
            backgroundColor: "var(--surface-2)",
            borderColor: "var(--border-subtle)",
            color: "var(--text)",
          }}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px]" style={{ color: "var(--muted)" }}>
            Nothing you explain is saved to history or disk — memory clears as soon as you close.
          </span>
          <div className="flex items-center gap-2">
            {inputText && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setInputText("")}
              >
                Clear
              </Button>
            )}
            <Button
              size="sm"
              disabled={!inputText.trim() || isBusy}
              onClick={() => void handleExplainNow()}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {isBusy ? "Samjha raha hoon..." : "Samjhao"}
            </Button>
          </div>
        </div>

        {samjhaoState && samjhaoState.status !== "idle" && (
          <div
            className="space-y-3 rounded-xl border p-4"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            {samjhaoState.status === "error" ||
            samjhaoState.status === "empty" ||
            samjhaoState.status === "blocked" ? (
              <div className="text-xs" style={{ color: "var(--danger)" }}>
                {samjhaoState.errorMessage}
              </div>
            ) : (
              <SamjhaoExplanationView
                answer={activeAnswer}
                turns={samjhaoState.turns}
                streaming={samjhaoState.status === "streaming"}
                truncated={samjhaoState.truncated}
                truncationNotice={samjhaoState.truncationNotice}
                fallbackNotice={samjhaoState.fallbackNotice}
              />
            )}

            <div
              className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="xs"
                  disabled={!activeAnswer.trim()}
                  onClick={() => void handleCopy()}
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  disabled={isBusy}
                  onClick={() => void window.flowApi.retrySamjhao()}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retry
                </Button>
              </div>

              {samjhaoState.providerName && (
                <span className="text-[11px]" style={{ color: "var(--muted)" }}>
                  {samjhaoState.cached ? "Cached" : samjhaoState.providerName}
                </span>
              )}
            </div>

            {samjhaoState.status === "done" && (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={followUpText}
                    onChange={(e) => setFollowUpText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void handleSendFollowUp();
                      }
                    }}
                    placeholder="Kuch aur puchhna hai? Ask a quick follow-up..."
                    className="flex-1 rounded-lg border px-3 py-1.5 text-xs outline-none focus:border-[var(--accent)]"
                    style={{
                      backgroundColor: "var(--surface-2)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text)",
                    }}
                  />
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={voice.transcribing || isBusy}
                    onClick={() => void voice.toggleVoiceFollowUp()}
                  >
                    {voice.recording ? (
                      <>
                        <Square className="h-3 w-3 fill-current" />
                        Send voice
                      </>
                    ) : (
                      <>
                        <Mic className="h-3.5 w-3.5" />
                        {voice.transcribing ? "Wait..." : "Voice"}
                      </>
                    )}
                  </Button>
                  <Button
                    variant="secondary"
                    size="xs"
                    disabled={!followUpText.trim()}
                    onClick={() => void handleSendFollowUp()}
                  >
                    <Send className="h-3.5 w-3.5" />
                    Ask
                  </Button>
                </div>
                {voice.voiceError && (
                  <p className="text-[11px]" style={{ color: "var(--danger)" }}>
                    {voice.voiceError}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
