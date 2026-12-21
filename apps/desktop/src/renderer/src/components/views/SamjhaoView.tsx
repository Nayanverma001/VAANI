import { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  Feather,
  Globe2,
  Lightbulb,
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
import { SPRING_SMOOTH } from "../../design/motion.js";
import { useSamjhaoVoiceFollowUp } from "../../hooks/useSamjhaoVoiceFollowUp.js";
import { SamjhaoExplanationView } from "../SamjhaoExplanationView.js";
import { SquishSwitch } from "../react-bits/SquishSwitch.js";
import { Button } from "../ui/button.js";
import { VaaniSelect } from "../ui/vaani-select.js";

interface SamjhaoViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>, feedback?: string) => Promise<void>;
}

const CLARITY_LANGUAGE_OPTIONS = [
  { value: "follow", label: "Follow Studio language" },
  { value: "en", label: "English / Hinglish" },
  { value: "hi", label: "Hindi" },
  { value: "mr", label: "Marathi" },
  { value: "ta", label: "Tamil" },
  { value: "te", label: "Telugu" },
  { value: "bn", label: "Bengali" },
];

const LEVEL_ICONS: Record<ExplainLevel, typeof Sparkles> = {
  hinglish: Globe2,
  hindi: BookOpen,
  "simple-english": Feather,
  eli5: Lightbulb,
};

/**
 * Vaani Clarity — minimalist editorial explainer workspace.
 * Select text in any app and trigger your shortcut, or paste directly inside the composer well.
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
    let ok = await window.flowApi.copyText(activeAnswer).catch(() => false);
    if (!ok) {
      ok = await navigator.clipboard
        .writeText(activeAnswer)
        .then(() => true)
        .catch(() => false);
    }
    if (ok) setCopied(true);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-24">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-3xl font-normal tracking-wider">Clarity</h1>
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase"
              style={{
                backgroundColor: "var(--accent-soft)",
                color: "var(--accent)",
              }}
            >
              Explain
            </span>
          </div>
          <p className="mt-1.5 text-xs" style={{ color: "var(--muted)" }}>
            Highlight complex text anywhere and press{" "}
            <kbd
              className="font-mono-key rounded-md border px-1.5 py-0.5 text-[11px]"
              style={{
                borderColor: "var(--well-border)",
                backgroundColor: "var(--well-bg)",
                color: "var(--text)",
              }}
            >
              {settings.samjhaoHotkey}
            </kbd>{" "}
            for instant plain-language clarity.
          </p>
        </div>

        <div
          className="vaani-glass flex items-center gap-2.5 rounded-full border py-1.5 pr-2 pl-3.5 text-[11.5px] font-medium"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{
              backgroundColor: settings.samjhaoEnabled ? "var(--accent-2)" : "var(--muted)",
              boxShadow: settings.samjhaoEnabled ? "0 0 8px var(--accent-2)" : undefined,
            }}
          />
          <span>{settings.samjhaoEnabled ? "Active" : "Paused"}</span>
          <SquishSwitch
            checked={settings.samjhaoEnabled}
            onChange={(checked) =>
              void onUpdateSettings(
                { samjhaoEnabled: checked },
                checked ? "Clarity hotkey enabled." : "Clarity hotkey paused."
              )
            }
            ariaLabel="Toggle Clarity global hotkey"
          />
        </div>
      </div>

      {/* Unified Controls + Tone Grid */}
      <section
        className="vaani-glass space-y-5 rounded-3xl border p-5 sm:p-6"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <span
              className="block text-[10.5px] font-semibold tracking-[0.08em] uppercase"
              style={{ color: "var(--muted)" }}
            >
              Shortcut
            </span>
            <VaaniSelect
              ariaLabel="Clarity global shortcut"
              className="w-full"
              value={settings.samjhaoHotkey}
              onValueChange={(val) =>
                void onUpdateSettings({ samjhaoHotkey: val }, "Clarity shortcut updated.")
              }
              options={SUPPORTED_SAMJHAO_HOTKEY_OPTIONS}
            />
          </div>

          <div className="space-y-1.5">
            <span
              className="block text-[10.5px] font-semibold tracking-[0.08em] uppercase"
              style={{ color: "var(--muted)" }}
            >
              Language
            </span>
            <VaaniSelect
              ariaLabel="Clarity explanation language"
              className="w-full"
              value={settings.samjhaoOutputLanguage}
              onValueChange={(val) =>
                void onUpdateSettings({ samjhaoOutputLanguage: val })
              }
              options={CLARITY_LANGUAGE_OPTIONS}
            />
          </div>
        </div>

        {hasConflict && (
          <div
            className="flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-[11.5px]"
            style={{
              borderColor: "color-mix(in srgb, var(--danger) 45%, transparent)",
              backgroundColor: "var(--danger-soft)",
              color: "var(--text)",
            }}
          >
            <AlertTriangle
              className="mt-0.5 h-3.5 w-3.5 shrink-0"
              style={{ color: "var(--danger)" }}
            />
            <span>
              Shares Left Alt with dictation (<code className="font-mono-key">{settings.hotkey}</code>). Switch Clarity to <code className="font-mono-key">Ctrl+Shift+E</code> or dictation to <code className="font-mono-key">Right Alt</code>.
            </span>
          </div>
        )}

        <div className="space-y-2">
          <span
            className="block text-[10.5px] font-semibold tracking-[0.08em] uppercase"
            style={{ color: "var(--muted)" }}
          >
            Tone
          </span>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {EXPLAIN_LEVEL_OPTIONS.map((opt) => {
              const active = settings.samjhaoLevel === opt.id;
              const Icon = LEVEL_ICONS[opt.id];
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-active={active}
                  onClick={() => void handleSwitchLevel(opt.id)}
                  className="vaani-tile flex cursor-pointer flex-col justify-between gap-3 rounded-2xl p-3.5 text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor: active
                          ? "var(--accent-soft)"
                          : "var(--surface)",
                        color: active ? "var(--accent)" : "var(--muted)",
                      }}
                    >
                      <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </span>
                    <span
                      className="h-1.5 w-1.5 rounded-full transition-opacity"
                      style={{
                        backgroundColor: "var(--accent)",
                        opacity: active ? 1 : 0,
                      }}
                    />
                  </div>
                  <div>
                    <div className="text-[12.5px] font-semibold tracking-tight" style={{ color: "var(--text)" }}>
                      {opt.label}
                    </div>
                    <div className="mt-0.5 text-[11px] leading-snug" style={{ color: "var(--muted)" }}>
                      {opt.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Seamless Editorial Composer Card */}
      <section
        className="vaani-glass overflow-hidden rounded-3xl border"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <div className="flex items-center gap-2 text-[11.5px] font-medium" style={{ color: "var(--text)" }}>
            <Sparkles className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />
            <span>Quick Explain</span>
          </div>
          <span className="font-mono-key text-[10.5px] tabular-nums" style={{ color: "var(--muted)" }}>
            {inputText.length} / {MAX_SAMJHAO_TEXT_CHARS}
          </span>
        </div>

        <div className="px-4">
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            rows={4}
            placeholder="Paste a legal clause, error log, email, or dense paragraph..."
            className="vaani-well w-full resize-none rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed outline-none transition-[border-color,box-shadow] focus:border-[var(--accent)] focus:shadow-[0_0_0_3px_var(--accent-soft)]"
            style={{ color: "var(--text)" }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <span className="text-[11px]" style={{ color: "var(--muted)" }}>
            Memory-only — cleared automatically when closed.
          </span>
          <div className="flex items-center gap-2">
            {inputText && (
              <Button variant="ghost" size="xs" onClick={() => setInputText("")}>
                Clear
              </Button>
            )}
            <Button
              size="sm"
              className="rounded-full px-4"
              disabled={!inputText.trim() || isBusy}
              onClick={() => void handleExplainNow()}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {isBusy ? "Explaining..." : "Explain"}
              {!isBusy && <ArrowUpRight className="h-3.5 w-3.5 opacity-75" />}
            </Button>
          </div>
        </div>

        {/* Streamed Explanation Surface */}
        {samjhaoState && samjhaoState.status !== "idle" && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_SMOOTH}
            className="space-y-3 border-t px-5 py-4"
            style={{
              borderColor: "var(--border-subtle)",
              backgroundColor: "color-mix(in srgb, var(--surface) 45%, transparent)",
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
              className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="xs"
                  className="rounded-full"
                  disabled={!activeAnswer.trim()}
                  onClick={() => void handleCopy()}
                >
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied ? "Copied" : "Copy"}
                </Button>
                <Button
                  variant="ghost"
                  size="xs"
                  className="rounded-full"
                  disabled={isBusy}
                  onClick={() => void window.flowApi.retrySamjhao()}
                >
                  <RotateCcw className="h-3 w-3" />
                  Retry
                </Button>
              </div>

              {samjhaoState.providerName && (
                <span className="text-[10.5px]" style={{ color: "var(--muted)" }}>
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
                    placeholder="Ask a quick follow-up..."
                    className="vaani-well flex-1 rounded-full px-3.5 py-1.5 text-xs outline-none focus:border-[var(--accent)]"
                    style={{ color: "var(--text)" }}
                  />
                  <Button
                    variant="outline"
                    size="xs"
                    className="rounded-full"
                    disabled={voice.transcribing || isBusy}
                    onClick={() => void voice.toggleVoiceFollowUp()}
                  >
                    {voice.recording ? (
                      <>
                        <Square className="h-3 w-3 fill-current" />
                        Send
                      </>
                    ) : (
                      <>
                        <Mic className="h-3 w-3" />
                        {voice.transcribing ? "Wait..." : "Voice"}
                      </>
                    )}
                  </Button>
                  <Button
                    variant="secondary"
                    size="xs"
                    className="rounded-full"
                    disabled={!followUpText.trim()}
                    onClick={() => void handleSendFollowUp()}
                  >
                    <Send className="h-3 w-3" />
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
          </motion.div>
        )}
      </section>
    </div>
  );
}
