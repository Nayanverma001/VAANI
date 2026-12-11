import { useState } from "react";
import { BookText, Plus, Trash2 } from "lucide-react";
import type { DictionaryEntry, NewDictionaryEntry } from "@flow/core";

interface DictionaryPanelProps {
  entries: DictionaryEntry[];
  onAdd: (entry: NewDictionaryEntry) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function DictionaryPanel({ entries, onAdd, onDelete }: DictionaryPanelProps) {
  const [term, setTerm] = useState("");
  const [variantsInput, setVariantsInput] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmedTerm = term.trim();
    if (!trimmedTerm) return;

    const spokenVariants = variantsInput
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    setSaving(true);
    try {
      await onAdd({ term: trimmedTerm, spokenVariants, autoLearned: false });
      setTerm("");
      setVariantsInput("");
    } finally {
      setSaving(false);
    }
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
          <BookText className="h-4 w-4" style={{ color: "var(--accent)" }} />
          <h2 className="text-sm font-semibold">Personal Dictionary</h2>
        </div>
        <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
          Sent to speech & text models + enforced after output ({entries.length} saved)
        </span>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="grid gap-2.5 sm:grid-cols-5">
        <input
          type="text"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Preferred spelling (e.g. Antigravity)"
          className="rounded-xl border px-3 py-2 text-xs outline-none sm:col-span-2"
          style={{
            backgroundColor: "var(--bg-subtle)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-primary)",
          }}
        />
        <input
          type="text"
          value={variantsInput}
          onChange={(e) => setVariantsInput(e.target.value)}
          placeholder="Optional misheard forms (comma separated)"
          className="rounded-xl border px-3 py-2 text-xs outline-none sm:col-span-2"
          style={{
            backgroundColor: "var(--bg-subtle)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-primary)",
          }}
        />
        <button
          type="submit"
          disabled={saving || !term.trim()}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-white disabled:opacity-40"
          style={{ backgroundColor: "var(--accent)" }}
        >
          <Plus className="h-3.5 w-3.5" /> Add Term
        </button>
      </form>

      {entries.length === 0 ? (
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          No custom words yet. Add names, brands, or technical terms so Flow never misspells them.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs"
              style={{
                backgroundColor: "var(--bg-subtle)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="flex items-center gap-1.5">
                <span className="font-semibold">{entry.term}</span>
                {entry.autoLearned && (
                  <span
                    className="rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                    style={{
                      backgroundColor: "var(--accent-soft)",
                      color: "var(--accent)",
                    }}
                  >
                    Learned
                  </span>
                )}
                {entry.spokenVariants.length > 0 && (
                  <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    ← {entry.spokenVariants.join(", ")}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => void onDelete(entry.id)}
                title={`Remove ${entry.term}`}
                className="opacity-65 hover:opacity-100"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
