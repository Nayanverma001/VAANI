import { useState } from "react";
import { motion } from "motion/react";
import { Check, Laptop, Plus, Sparkles, Trash2 } from "lucide-react";
import {
  SUPPORTED_LANGUAGES,
  type ActiveWindowInfo,
  type AppStyleRule,
  type CustomStyle,
  type NewAppStyleRule,
  type NewCustomStyle,
  type WritingStyle,
} from "@flow/core";
import { SPRING_SMOOTH } from "../design/motion.js";
import { SquishSwitch } from "./react-bits/SquishSwitch.js";
import { Button } from "./ui/button.js";

interface StylesPanelProps {
  customStyles: CustomStyle[];
  activeCustomStyleId?: string;
  appRules: AppStyleRule[];
  onSelectCustomStyle: (id: string | undefined) => Promise<void>;
  onAddCustomStyle: (style: NewCustomStyle) => Promise<void>;
  onDeleteCustomStyle: (id: string) => Promise<void>;
  onAddAppRule: (rule: NewAppStyleRule) => Promise<void>;
  onToggleAppRule: (id: string, enabled: boolean) => Promise<void>;
  onDeleteAppRule: (id: string) => Promise<void>;
  onDetectLastWindow: () => Promise<ActiveWindowInfo | undefined>;
}

const BASE_STYLES: Array<{ value: WritingStyle; label: string }> = [
  { value: "casual", label: "Casual" },
  { value: "formal", label: "Formal" },
  { value: "professional", label: "Professional" },
  { value: "exact", label: "Exact words" },
];

export function StylesPanel({
  customStyles,
  activeCustomStyleId,
  appRules,
  onSelectCustomStyle,
  onAddCustomStyle,
  onDeleteCustomStyle,
  onAddAppRule,
  onToggleAppRule,
  onDeleteAppRule,
  onDetectLastWindow,
}: StylesPanelProps) {
  const [styleName, setStyleName] = useState("");
  const [baseStyle, setBaseStyle] = useState<WritingStyle>("professional");
  const [instructions, setInstructions] = useState("");
  const [savingStyle, setSavingStyle] = useState(false);

  const [appPattern, setAppPattern] = useState("");
  const [ruleLabel, setRuleLabel] = useState("");
  const [ruleWritingStyle, setRuleWritingStyle] = useState<WritingStyle | "">("casual");
  const [ruleCustomStyleId, setRuleCustomStyleId] = useState<string>("");
  const [ruleLanguage, setRuleLanguage] = useState<string>("");
  const [detectedHint, setDetectedHint] = useState<string>("");
  const [savingRule, setSavingRule] = useState(false);

  async function handleCreateStyle(event: React.FormEvent) {
    event.preventDefault();
    if (!styleName.trim() || !instructions.trim()) return;
    setSavingStyle(true);
    try {
      await onAddCustomStyle({
        name: styleName.trim(),
        baseStyle,
        instructions: instructions.trim(),
      });
      setStyleName("");
      setInstructions("");
    } finally {
      setSavingStyle(false);
    }
  }

  async function handleUseLastWindow() {
    const win = await onDetectLastWindow();
    if (!win) {
      setDetectedHint("Switch briefly to Chrome, WhatsApp, Notepad, or VS Code, then click again.");
      return;
    }

    const browserNames = new Set(["chrome", "msedge", "firefox", "brave", "opera", "arc"]);
    const isBrowser = browserNames.has(win.appName.toLowerCase());
    const pagePrefix = win.windowTitle.split(/\s[-—|]\s/)[0]?.trim() ?? "";

    const pattern = isBrowser && pagePrefix ? pagePrefix.toLowerCase() : win.appName;
    const label = isBrowser && pagePrefix ? pagePrefix : win.appName;

    setAppPattern(pattern);
    setRuleLabel(label);
    setDetectedHint(`Detected: ${win.appName} — "${win.windowTitle || win.appName}"`);
  }

  async function handleCreateRule(event: React.FormEvent) {
    event.preventDefault();
    if (!appPattern.trim()) return;

    setSavingRule(true);
    try {
      await onAddAppRule({
        appPattern: appPattern.trim(),
        label: ruleLabel.trim() || appPattern.trim(),
        writingStyle: ruleCustomStyleId ? undefined : ruleWritingStyle || undefined,
        customStyleId: ruleCustomStyleId || undefined,
        outputLanguage: ruleLanguage || undefined,
        enabled: true,
      });
      setAppPattern("");
      setRuleLabel("");
      setRuleCustomStyleId("");
      setRuleLanguage("");
    } finally {
      setSavingRule(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-24">
      <div>
        <h1 className="font-display text-3xl font-normal tracking-wider">Styles and app rules</h1>
        <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
          Create plain-language tone presets and switch writing styles automatically per app
        </p>
      </div>

      {/* Custom Writing Styles */}
      <section
        className="vaani-glass space-y-4 rounded-2xl border p-5"
        style={{
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" strokeWidth={1.5} style={{ color: "var(--muted)" }} />
            <h2 className="font-display text-[17px] font-normal tracking-wider">Custom writing styles</h2>
          </div>
          {activeCustomStyleId && (
            <button
              type="button"
              onClick={() => void onSelectCustomStyle(undefined)}
              className="text-xs underline-offset-2 hover:underline"
              style={{ color: "var(--muted)" }}
            >
              Use standard tone preset instead
            </button>
          )}
        </div>

        <form onSubmit={(e) => void handleCreateStyle(e)} className="grid gap-2 sm:grid-cols-12">
          <input
            type="text"
            value={styleName}
            onChange={(e) => setStyleName(e.target.value)}
            placeholder="Name (e.g. Founder crisp)"
            className="rounded-xl border px-3 py-2 text-xs outline-none sm:col-span-3"
            style={{
              backgroundColor: "var(--surface-2)",
              borderColor: "var(--border-subtle)",
              color: "var(--text)",
            }}
          />
          <select
            aria-label="Base writing style"
            value={baseStyle}
            onChange={(e) => setBaseStyle(e.target.value as WritingStyle)}
            className="rounded-xl border px-2.5 py-2 text-xs outline-none sm:col-span-3"
            style={{
              backgroundColor: "var(--surface-2)",
              borderColor: "var(--border-subtle)",
              color: "var(--text)",
            }}
          >
            {BASE_STYLES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="e.g. Concise bullets, friendly sign-off"
            className="rounded-xl border px-3 py-2 text-xs outline-none sm:col-span-4"
            style={{
              backgroundColor: "var(--surface-2)",
              borderColor: "var(--border-subtle)",
              color: "var(--text)",
            }}
          />
          <Button
            type="submit"
            disabled={savingStyle || !styleName.trim() || !instructions.trim()}
            className="h-9 sm:col-span-2"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </Button>
        </form>

        {customStyles.length === 0 ? (
          <p className="text-xs" style={{ color: "var(--muted)" }}>
            No custom styles yet. Create reusable tone instructions for emails, messages, or notes.
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {customStyles.map((style) => {
              const active = activeCustomStyleId === style.id;
              return (
                <motion.div
                  key={style.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={SPRING_SMOOTH}
                  className="vaani-btn-sheen flex items-start justify-between gap-2 rounded-xl border p-3.5 text-xs [transition:transform_180ms_cubic-bezier(0.22,1,0.36,1),border-color_160ms_ease,background-color_160ms_ease,box-shadow_220ms_ease] hover:-translate-y-[2px] hover:border-[var(--accent)] hover:shadow-[0_10px_24px_-8px_var(--accent-soft)]"
                  style={{
                    backgroundColor: active ? "var(--accent-soft)" : "var(--surface-2)",
                    borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => void onSelectCustomStyle(active ? undefined : style.id)}
                    className="flex-1 cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-1.5 font-semibold">
                      {active && <Check className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />}
                      <span>{style.name}</span>
                      <span
                        className="rounded-full border px-1.5 py-0.5 text-[10px] font-normal"
                        style={{ borderColor: "var(--border-subtle)", color: "var(--muted)" }}
                      >
                        {style.baseStyle}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px]" style={{ color: "var(--muted)" }}>
                      {style.instructions}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteCustomStyle(style.id)}
                    title={`Delete ${style.name}`}
                    className="cursor-pointer rounded-lg p-1 opacity-60 [transition:opacity_150ms_ease,color_150ms_ease,background-color_150ms_ease,transform_140ms_ease] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] hover:opacity-100 active:scale-95"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>

      {/* Per-App Automatic Style Rules */}
      <section
        className="vaani-glass space-y-4 rounded-2xl border p-5"
        style={{
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Laptop className="h-4 w-4" strokeWidth={1.5} style={{ color: "var(--muted)" }} />
            <h2 className="font-display text-[17px] font-normal tracking-wider">Automatic app rules</h2>
          </div>
          <Button variant="outline" size="xs" onClick={() => void handleUseLastWindow()}>
            Use last external app
          </Button>
        </div>

        {detectedHint && (
          <p className="text-[11px]" style={{ color: "var(--muted)" }}>
            {detectedHint}
          </p>
        )}

        <form onSubmit={(e) => void handleCreateRule(e)} className="grid gap-2 sm:grid-cols-12">
          <input
            type="text"
            value={appPattern}
            onChange={(e) => setAppPattern(e.target.value)}
            placeholder="Match app (e.g. whatsapp, gmail)"
            className="rounded-xl border px-3 py-2 text-xs outline-none sm:col-span-4"
            style={{
              backgroundColor: "var(--surface-2)",
              borderColor: "var(--border-subtle)",
              color: "var(--text)",
            }}
          />
          <select
            aria-label="Rule writing style"
            value={ruleCustomStyleId ? `custom:${ruleCustomStyleId}` : ruleWritingStyle}
            onChange={(e) => {
              const val = e.target.value;
              if (val.startsWith("custom:")) {
                setRuleCustomStyleId(val.slice(7));
                setRuleWritingStyle("");
              } else {
                setRuleCustomStyleId("");
                setRuleWritingStyle(val as WritingStyle | "");
              }
            }}
            className="rounded-xl border px-2.5 py-2 text-xs outline-none sm:col-span-3"
            style={{
              backgroundColor: "var(--surface-2)",
              borderColor: "var(--border-subtle)",
              color: "var(--text)",
            }}
          >
            <option value="">Default tone</option>
            {BASE_STYLES.map((item) => (
              <option key={item.value} value={item.value}>
                Tone: {item.label}
              </option>
            ))}
            {customStyles.map((style) => (
              <option key={style.id} value={`custom:${style.id}`}>
                Custom: {style.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Rule output language"
            value={ruleLanguage}
            onChange={(e) => setRuleLanguage(e.target.value)}
            className="rounded-xl border px-2.5 py-2 text-xs outline-none sm:col-span-3"
            style={{
              backgroundColor: "var(--surface-2)",
              borderColor: "var(--border-subtle)",
              color: "var(--text)",
            }}
          >
            <option value="">Any language</option>
            <option value="auto">Same as spoken</option>
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.name}
              </option>
            ))}
          </select>
          <Button type="submit" disabled={savingRule || !appPattern.trim()} className="h-9 sm:col-span-2">
            <Plus className="h-3.5 w-3.5" /> Add Rule
          </Button>
        </form>

        {appRules.length === 0 ? (
          <p className="text-xs" style={{ color: "var(--muted)" }}>
            Example: match &ldquo;whatsapp&rdquo; for Casual Hinglish or &ldquo;gmail&rdquo; for
            Professional English.
          </p>
        ) : (
          <div className="space-y-2">
            {appRules.map((rule) => {
              const linkedStyle = rule.customStyleId
                ? customStyles.find((s) => s.id === rule.customStyleId)?.name
                : rule.writingStyle;

              return (
                <div
                  key={rule.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs"
                  style={{
                    backgroundColor: "var(--surface-2)",
                    borderColor: "var(--border-subtle)",
                    opacity: rule.enabled ? 1 : 0.6,
                  }}
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <SquishSwitch
                      width={36}
                      height={20}
                      radius={10}
                      checked={rule.enabled}
                      onChange={(checked) => void onToggleAppRule(rule.id, checked)}
                      ariaLabel={`Toggle rule ${rule.label}`}
                    />
                    <span className="font-medium">{rule.label}</span>
                    <span className="font-mono-key text-[11px]" style={{ color: "var(--muted)" }}>
                      {rule.appPattern}
                    </span>
                    {linkedStyle && (
                      <span
                        className="rounded-md border px-2 py-0.5 text-[11px] font-medium"
                        style={{
                          backgroundColor: "var(--surface)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text)",
                        }}
                      >
                        {linkedStyle}
                      </span>
                    )}
                    {rule.outputLanguage && (
                      <span
                        className="font-mono-key rounded-md border px-2 py-0.5 text-[11px]"
                        style={{
                          borderColor: "var(--border-subtle)",
                          color: "var(--muted)",
                        }}
                      >
                        {rule.outputLanguage.toUpperCase()}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDeleteAppRule(rule.id)}
                    aria-label={`Remove ${rule.label}`}
                    className="cursor-pointer rounded-lg p-1.5 opacity-60 [transition:opacity_150ms_ease,color_150ms_ease,background-color_150ms_ease,transform_140ms_ease] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] hover:opacity-100 active:scale-95"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
