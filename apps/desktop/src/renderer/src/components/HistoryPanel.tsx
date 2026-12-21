import { useState } from "react";
import { motion } from "motion/react";
import { Check, Copy, History, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  extractDictionarySuggestions,
  type DictationHistoryEntry,
  type DictionarySuggestion,
  type NewDictionaryEntry,
} from "@flow/core";
import { SPRING_SMOOTH } from "../design/motion.js";
import { Button } from "./ui/button.js";

interface HistoryPanelProps {
  entries: DictationHistoryEntry[];
  onDelete: (id: string) => Promise<void>;
  onClear: () => Promise<void>;
  onUpdate: (id: string, finalText: string) => Promise<DictationHistoryEntry | undefined>;
  onLearnTerm: (entry: NewDictionaryEntry) => Promise<void>;
}

export function HistoryPanel({
  entries,
  onDelete,
  onClear,
  onUpdate,
  onLearnTerm,
}: HistoryPanelProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [suggestionsByEntry, setSuggestionsByEntry] = useState<
    Record<string, DictionarySuggestion[]>
  >({});
  const [learnedKeys, setLearnedKeys] = useState<Set<string>>(new Set());

  async function handleCopy(entry: DictationHistoryEntry) {
    let ok = await window.flowApi.copyText(entry.finalText).catch(() => false);
    if (!ok) {
      ok = await navigator.clipboard
        .writeText(entry.finalText)
        .then(() => true)
        .catch(() => false);
    }
    if (ok) {
      setCopiedId(entry.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === entry.id ? null : prev)), 1400);
    }
  }

  function startEditing(entry: DictationHistoryEntry) {
    setEditingId(entry.id);
    setEditDraft(entry.finalText);
  }

  function cancelEditing() {
    setEditingId(null);
    setEditDraft("");
  }

  async function saveEdit(entry: DictationHistoryEntry) {
    const clean = editDraft.trim();
    if (!clean) return;

    setSavingId(entry.id);
    try {
      const updated = await onUpdate(entry.id, clean);
      if (updated) {
        const suggestions = extractDictionarySuggestions(entry.finalText, clean);
        setSuggestionsByEntry((prev) => ({
          ...prev,
          [entry.id]: suggestions,
        }));
      }
      setEditingId(null);
      setEditDraft("");
    } finally {
      setSavingId(null);
    }
  }

  async function acceptSuggestion(entryId: string, suggestion: DictionarySuggestion) {
    const key = `${entryId}:${suggestion.term.toLowerCase()}`;
    await onLearnTerm({
      term: suggestion.term,
      spokenVariants: suggestion.spokenVariants,
      autoLearned: true,
    });
    setLearnedKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-normal tracking-wider">History</h1>
          <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
            Review past dictations, edit spellings inline, and save words to your dictionary
          </p>
        </div>

        {entries.length > 0 && (
          <Button variant="outline" size="xs" onClick={() => void onClear()}>
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} /> Clear all
          </Button>
        )}
      </div>

      {entries.length === 0 ? (
        <div
          className="vaani-glass flex flex-col items-center justify-center rounded-2xl border py-14 text-center"
          style={{
            borderColor: "var(--border-subtle)",
          }}
        >
          <History className="mb-3 h-6 w-6 opacity-50" strokeWidth={1.5} style={{ color: "var(--muted)" }} />
          <p className="text-sm font-medium">No dictations yet</p>
          <p className="mt-1 max-w-sm text-xs" style={{ color: "var(--muted)" }}>
            Hold your hotkey and speak in any language — spoken transcripts and typed output
            appear side by side here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {entries.slice(0, 20).map((entry, idx) => {
            const isEditing = editingId === entry.id;
            const suggestions = suggestionsByEntry[entry.id] ?? [];

            return (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...SPRING_SMOOTH, delay: Math.min(idx * 0.03, 0.18) }}
                className="vaani-glass space-y-3 rounded-2xl border p-4 [transition:border-color_160ms_ease]"
                style={{
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="font-mono-key rounded-md border px-2 py-0.5 text-[11px]"
                      style={{
                        backgroundColor: "var(--surface-2)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--text)",
                      }}
                    >
                      {entry.outputLanguage.toUpperCase()} · {entry.outputScript} · {entry.writingStyle}
                    </span>
                    {entry.targetApp && (
                      <span
                        className="rounded-md border px-2 py-0.5 text-[11px]"
                        style={{
                          backgroundColor: "var(--surface-2)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--muted)",
                        }}
                      >
                        {entry.targetApp}
                      </span>
                    )}
                    <span className="font-mono-key text-[11px] tabular-nums" style={{ color: "var(--muted)" }}>
                      {entry.totalMs} ms
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!isEditing && (
                      <Button variant="ghost" size="xs" onClick={() => startEditing(entry)}>
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} /> Edit
                      </Button>
                    )}
                    <Button variant="outline" size="xs" onClick={() => void handleCopy(entry)}>
                      {copiedId === entry.id ? (
                        <>
                          <Check className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} strokeWidth={1.5} /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.5} /> Copy
                        </>
                      )}
                    </Button>
                    <button
                      type="button"
                      onClick={() => void onDelete(entry.id)}
                      aria-label="Delete entry"
                      className="cursor-pointer rounded-lg p-1.5 opacity-60 [transition:opacity_150ms_ease,color_150ms_ease,background-color_150ms_ease,transform_140ms_ease] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] hover:opacity-100 active:scale-95"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="space-y-2">
                    <textarea
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      rows={2}
                      className="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                      style={{
                        backgroundColor: "var(--surface-2)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--text)",
                      }}
                    />
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="outline" size="xs" onClick={cancelEditing}>
                        <X className="h-3.5 w-3.5" strokeWidth={1.5} /> Cancel
                      </Button>
                      <Button
                        size="xs"
                        disabled={savingId === entry.id || !editDraft.trim()}
                        onClick={() => void saveEdit(entry)}
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={1.5} /> Save
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div
                      className="rounded-lg px-3 py-2.5"
                      style={{ backgroundColor: "var(--surface-2)" }}
                    >
                      <span className="block text-xs" style={{ color: "var(--muted)" }}>
                        Spoken
                      </span>
                      <p className="mt-1 text-xs leading-relaxed opacity-85">{entry.rawTranscript}</p>
                    </div>
                    <div
                      className="rounded-lg border px-3 py-2.5"
                      style={{
                        backgroundColor: "var(--surface-2)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      <span className="block text-xs font-medium" style={{ color: "var(--accent)" }}>
                        Written
                      </span>
                      <p className="mt-1 text-xs leading-relaxed font-medium">{entry.finalText}</p>
                    </div>
                  </div>
                )}

                {suggestions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                    <span style={{ color: "var(--muted)" }}>Save spelling:</span>
                    {suggestions.map((suggestion) => {
                      const key = `${entry.id}:${suggestion.term.toLowerCase()}`;
                      const learned = learnedKeys.has(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={learned}
                          onClick={() => void acceptSuggestion(entry.id, suggestion)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium [transition:transform_140ms_ease,border-color_150ms_ease,background-color_150ms_ease] hover:-translate-y-[1px] hover:border-[var(--accent)] hover:bg-[var(--surface-2)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-65"
                          style={{
                            backgroundColor: learned ? "var(--accent-2-soft)" : "var(--surface-2)",
                            borderColor: "var(--border-subtle)",
                          }}
                        >
                          {learned ? (
                            <>
                              <Check className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} strokeWidth={1.5} />
                              Saved &ldquo;{suggestion.term}&rdquo;
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} style={{ color: "var(--accent)" }} />
                              Add &ldquo;{suggestion.term}&rdquo;
                              {suggestion.spokenVariants.length > 0 && (
                                <span style={{ color: "var(--muted)" }}>
                                  (was &ldquo;{suggestion.spokenVariants[0]}&rdquo;)
                                </span>
                              )}
                            </>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
