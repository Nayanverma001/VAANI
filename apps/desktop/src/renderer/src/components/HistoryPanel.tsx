import { useState } from "react";
import { Check, Copy, History, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  extractDictionarySuggestions,
  type DictationHistoryEntry,
  type DictionarySuggestion,
  type NewDictionaryEntry,
} from "@flow/core";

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
    <section
      className="space-y-4 rounded-2xl border p-5"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4" style={{ color: "var(--accent)" }} />
          <h2 className="text-sm font-semibold">Recent Dictation History</h2>
        </div>

        {entries.length > 0 && (
          <button
            type="button"
            onClick={() => void onClear()}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium opacity-80 hover:opacity-100"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <Trash2 className="h-3 w-3" /> Clear All
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          No history yet. Speak with your hotkey or Test Speak to log transcripts, final text,
          insertion method, and latency.
        </p>
      ) : (
        <div className="space-y-2.5">
          {entries.slice(0, 10).map((entry) => {
            const isEditing = editingId === entry.id;
            const suggestions = suggestionsByEntry[entry.id] ?? [];

            return (
              <div
                key={entry.id}
                className="space-y-2 rounded-xl border p-3.5"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="rounded-full px-2 py-0.5 font-medium"
                      style={{
                        backgroundColor: "var(--accent-soft)",
                        color: "var(--accent)",
                      }}
                    >
                      {entry.outputLanguage.toUpperCase()} ({entry.outputScript}) •{" "}
                      {entry.writingStyle}
                    </span>
                    {entry.targetApp && (
                      <span
                        className="rounded-full border px-2 py-0.5"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        {entry.targetApp}
                      </span>
                    )}
                    <span
                      className="rounded-full border px-2 py-0.5"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      {entry.insertionMethod}
                    </span>
                    <span
                      className="rounded-full border px-2 py-0.5"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      {entry.totalMs} ms
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => startEditing(entry)}
                        className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px]"
                        style={{
                          backgroundColor: "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                        }}
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopy(entry)}
                      className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px]"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      {copiedId === entry.id ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-500" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDelete(entry.id)}
                      title="Delete entry"
                      className="rounded-lg border p-1 opacity-70 hover:opacity-100"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="space-y-2 pt-1">
                    <textarea
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      rows={2}
                      className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--text-primary)",
                      }}
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={cancelEditing}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px]"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        <X className="h-3 w-3" /> Cancel
                      </button>
                      <button
                        type="button"
                        disabled={savingId === entry.id || !editDraft.trim()}
                        onClick={() => void saveEdit(entry)}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-white disabled:opacity-40"
                        style={{ backgroundColor: "var(--accent)" }}
                      >
                        <Check className="h-3 w-3" /> Save & Detect Terms
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <p className="text-xs opacity-75">
                      <span className="font-semibold">Spoken: </span>
                      {entry.rawTranscript}
                    </p>
                    <p className="text-xs font-medium">
                      <span style={{ color: "var(--accent)" }}>Typed: </span>
                      {entry.finalText}
                    </p>
                  </div>
                )}

                {suggestions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                    <span style={{ color: "var(--text-muted)" }}>
                      Learn spelling for next time:
                    </span>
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
                            backgroundColor: learned
                              ? "rgba(16, 185, 129, 0.14)"
                              : "var(--bg-surface)",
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
                                <span style={{ color: "var(--text-muted)" }}>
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
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
