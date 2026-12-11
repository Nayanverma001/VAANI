import { useState } from "react";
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
      setDetectedHint("Switch to another app first, then click again.");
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
    <section
      className="space-y-5 rounded-2xl border p-5"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      {/* Custom Writing Styles */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" style={{ color: "var(--accent)" }} />
            <h2 className="text-sm font-semibold">Custom Writing Styles</h2>
          </div>
          {activeCustomStyleId && (
            <button
              type="button"
              onClick={() => void onSelectCustomStyle(undefined)}
              className="text-[11px] underline opacity-75 hover:opacity-100"
            >
              Clear active custom style
            </button>
          )}
        </div>

        <form onSubmit={(e) => void handleCreateStyle(e)} className="grid gap-2 sm:grid-cols-6">
          <input
            type="text"
            value={styleName}
            onChange={(e) => setStyleName(e.target.value)}
            placeholder="Style name (e.g. Founder crisp)"
            className="rounded-xl border px-3 py-2 text-xs outline-none sm:col-span-2"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          />
          <select
            value={baseStyle}
            onChange={(e) => setBaseStyle(e.target.value as WritingStyle)}
            className="rounded-xl border px-2.5 py-2 text-xs outline-none"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            {BASE_STYLES.map((item) => (
              <option key={item.value} value={item.value}>
                Base: {item.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="Prompt instructions (e.g. Concise bullet points, direct CTA)"
            className="rounded-xl border px-3 py-2 text-xs outline-none sm:col-span-2"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          />
          <button
            type="submit"
            disabled={savingStyle || !styleName.trim() || !instructions.trim()}
            className="inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-medium text-white disabled:opacity-40"
            style={{ backgroundColor: "var(--accent)" }}
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </form>

        {customStyles.length === 0 ? (
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            No custom styles yet. Create reusable tone instructions for emails, chat, or coding notes.
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {customStyles.map((style) => {
              const active = activeCustomStyleId === style.id;
              return (
                <div
                  key={style.id}
                  className="flex items-start justify-between gap-2 rounded-xl border p-3 text-xs"
                  style={{
                    backgroundColor: active ? "var(--accent-soft)" : "var(--bg-subtle)",
                    borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => void onSelectCustomStyle(active ? undefined : style.id)}
                    className="flex-1 text-left"
                  >
                    <div className="flex items-center gap-1.5 font-semibold">
                      {active && <Check className="h-3.5 w-3.5 text-emerald-500" />}
                      <span>{style.name}</span>
                      <span
                        className="rounded-full border px-1.5 py-0.5 text-[10px] font-normal"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        {style.baseStyle}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px]" style={{ color: "var(--text-muted)" }}>
                      {style.instructions}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteCustomStyle(style.id)}
                    title={`Delete ${style.name}`}
                    className="rounded-lg border p-1 opacity-70 hover:opacity-100"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Per-App Auto Style Rules */}
      <div className="space-y-3 border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Laptop className="h-4 w-4" style={{ color: "var(--accent)" }} />
            <h2 className="text-sm font-semibold">Per-App Automatic Rules</h2>
          </div>
          <button
            type="button"
            onClick={() => void handleUseLastWindow()}
            className="rounded-lg border px-2.5 py-1 text-[11px] font-medium hover:opacity-85"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
            }}
          >
            Use Last External App
          </button>
        </div>

        {detectedHint && (
          <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
            {detectedHint}
          </p>
        )}

        <form onSubmit={(e) => void handleCreateRule(e)} className="grid gap-2 sm:grid-cols-6">
          <input
            type="text"
            value={appPattern}
            onChange={(e) => setAppPattern(e.target.value)}
            placeholder="Match app/title (e.g. whatsapp, gmail, code)"
            className="rounded-xl border px-3 py-2 text-xs outline-none sm:col-span-2"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          />
          <select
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
            className="rounded-xl border px-2.5 py-2 text-xs outline-none sm:col-span-2"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <option value="">Keep global style</option>
            {BASE_STYLES.map((item) => (
              <option key={item.value} value={item.value}>
                Preset: {item.label}
              </option>
            ))}
            {customStyles.map((style) => (
              <option key={style.id} value={`custom:${style.id}`}>
                Custom: {style.name}
              </option>
            ))}
          </select>
          <select
            value={ruleLanguage}
            onChange={(e) => setRuleLanguage(e.target.value)}
            className="rounded-xl border px-2.5 py-2 text-xs outline-none"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <option value="">Keep global lang</option>
            <option value="auto">Same as spoken</option>
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={savingRule || !appPattern.trim()}
            className="inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-medium text-white disabled:opacity-40"
            style={{ backgroundColor: "var(--accent)" }}
          >
            <Plus className="h-3.5 w-3.5" /> Add Rule
          </button>
        </form>

        {appRules.length === 0 ? (
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            No per-app rules yet. Example: match &ldquo;whatsapp&rdquo; for Casual Hinglish or
            &ldquo;gmail&rdquo; for Professional English.
          </p>
        ) : (
          <div className="space-y-1.5">
            {appRules.map((rule) => {
              const linkedStyle = rule.customStyleId
                ? customStyles.find((s) => s.id === rule.customStyleId)?.name
                : rule.writingStyle;

              return (
                <div
                  key={rule.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-subtle)",
                    opacity: rule.enabled ? 1 : 0.6,
                  }}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(e) => void onToggleAppRule(rule.id, e.target.checked)}
                    />
                    <span className="font-semibold">{rule.label}</span>
                    <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                      matches &ldquo;{rule.appPattern}&rdquo;
                    </span>
                    {linkedStyle && (
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                        style={{
                          backgroundColor: "var(--accent-soft)",
                          color: "var(--accent)",
                        }}
                      >
                        {linkedStyle}
                      </span>
                    )}
                    {rule.outputLanguage && (
                      <span
                        className="rounded-full border px-2 py-0.5 text-[10px]"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        {rule.outputLanguage.toUpperCase()}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void onDeleteAppRule(rule.id)}
                    title={`Remove ${rule.label}`}
                    className="rounded-lg border p-1 opacity-70 hover:opacity-100"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
