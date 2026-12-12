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
    await navigator.clipboard.writeText(entry.finalText);
    setCopiedId(entry.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === entry.id ? null : prev)), 1400);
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
    <div className="mx-auto max-w-3xl space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">History</h1>
          <p className="text-xs" style={{ color: "var(--muted)" }}>
            Review past dictations, fix spellings inline, and teach Vaani your vocabulary.
          </p>
        </div>

        {entries.length > 0 && (
          <Button variant="outline" size="xs" onClick={() => void onClear()}>
            <Trash2 className="h-3 w-3" /> Clear All
          </Button>
        )}
      </div>

      {entries.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center rounded-2xl border py-14 text-center"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <History className="mb-3 h-7 w-7 opacity-45" style={{ color: "var(--accent)" }} />
          <p className="text-sm font-medium">No dictations yet</p>
          <p className="mt-1 max-w-sm text-xs" style={{ color: "var(--muted)" }}>
            Hold your hotkey and speak in any language — your spoken words and final typed text
            will appear side by side here.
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
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...SPRING_SMOOTH, delay: Math.min(idx * 0.03, 0.2) }}
                className="space-y-3 rounded-2xl border p-4"
                style={{
                  backgroundColor: "var(--surface)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="rounded-full px-2.5 py-0.5 font-medium"
                      style={{
                        backgroundColor: "var(--accent-soft)",
                        color: "var(--accent)",
                      }}
                    >
                      {entry.outputLanguage.toUpperCase()} ({entry.outputScript}) • {entry.writingStyle}
                    </span>
                    {entry.targetApp && (
                      <span
                        className="rounded-full border px-2 py-0.5"
                        style={{
                          backgroundColor: "var(--surface-2)",
                          borderColor: "var(--border-subtle)",
                        }}
                      >
                        {entry.targetApp}
                      </span>
                    )}
                    <span className="font-mono-key text-[10px]" style={{ color: "var(--muted)" }}>
                      {entry.totalMs} ms
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!isEditing && (
                      <Button variant="ghost" size="xs" onClick={() => startEditing(entry)}>
                        <Pencil className="h-3 w-3" /> Edit
                      </Button>
                    )}
                    <Button variant="outline" size="xs" onClick={() => void handleCopy(entry)}>
                      {copiedId === entry.id ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-500" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy
                        </>
                      )}
                    </Button>
                    <button
                      type="button"
                      onClick={() => void onDelete(entry.id)}
                      title="Delete entry"
                      className="rounded-lg p-1.5 opacity-60 hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="space-y-2">
                    <textarea
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      rows={2}
                      className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                      style={{
                        backgroundColor: "var(--surface-2)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--text)",
                      }}
                    />
                    <div className="flex items-center justify-end gap-2">
                      <Button variant="outline" size="xs" onClick={cancelEditing}>
                        <X className="h-3 w-3" /> Cancel
                      </Button>
                      <Button
                        size="xs"
                        disabled={savingId === entry.id || !editDraft.trim()}
                        onClick={() => void saveEdit(entry)}
                      >
                        <Check className="h-3 w-3" /> Save & Detect Words
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div
                      className="rounded-xl px-3 py-2"
                      style={{ backgroundColor: "var(--surface-2)" }}
                    >
                      <span className="block text-[10px] uppercase tracking-wide" style={{ color: "var(--muted)" }}>
                        Spoken
                      </span>
                      <p className="mt-0.5 text-xs opacity-85">{entry.rawTranscript}</p>
                    </div>
                    <div
                      className="rounded-xl border px-3 py-2"
                      style={{
                        backgroundColor: "var(--surface-2)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      <span className="block text-[10px] uppercase tracking-wide" style={{ color: "var(--accent)" }}>
                        Written
                      </span>
                      <p className="mt-0.5 text-xs font-medium">{entry.finalText}</p>
                    </div>
                  </div>
                )}

                {suggestions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                    <span style={{ color: "var(--muted)" }}>Remember spelling:</span>
                    {suggestions.map((suggestion) => {
                      const key = `${entry.id}:${suggestion.term.toLowerCase()}`;
                      const learned = learnedKeys.has(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={learned}
                          onClick={() => void acceptSuggestion(entry.id, suggestion)}
                          className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium disabled:opacity-65"
                          style={{
                            backgroundColor: learned ? "var(--accent-2-soft)" : "var(--surface-2)",
                            borderColor: "var(--border-subtle)",
                          }}
                        >
                          {learned ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-500" />
                              Saved &ldquo;{suggestion.term}&rdquo;
                            </>
                          ) : (
                            <>
                              <Plus className="h-3 w-3" style={{ color: "var(--accent)" }} />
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
