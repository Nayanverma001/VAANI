import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { BookText, Plus, Search, Trash2 } from "lucide-react";
import type { DictionaryEntry, NewDictionaryEntry } from "@flow/core";
import { SPRING_SMOOTH } from "../design/motion.js";
import { Button } from "./ui/button.js";

interface DictionaryPanelProps {
  entries: DictionaryEntry[];
  onAdd: (entry: NewDictionaryEntry) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function DictionaryPanel({ entries, onAdd, onDelete }: DictionaryPanelProps) {
  const [term, setTerm] = useState("");
  const [variantsInput, setVariantsInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [saving, setSaving] = useState(false);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (item) =>
        item.term.toLowerCase().includes(q) ||
        item.spokenVariants.some((v) => v.toLowerCase().includes(q))
    );
  }, [entries, searchQuery]);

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
    <div className="mx-auto max-w-4xl space-y-6 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Dictionary</h1>
          <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
            Personal names, brands, and spellings used when Vaani writes ({entries.length} saved)
          </p>
        </div>

        {entries.length > 0 && (
          <div className="relative w-56">
            <Search
              className="pointer-events-none absolute top-2.5 left-3 h-4 w-4"
              strokeWidth={1.5}
              style={{ color: "var(--muted)" }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search spellings"
              className="w-full rounded-lg border py-2 pr-3 pl-9 text-xs outline-none focus:border-[var(--accent)]"
              style={{
                backgroundColor: "var(--surface)",
                borderColor: "var(--border-subtle)",
                color: "var(--text)",
              }}
            />
          </div>
        )}
      </div>

      <section
        className="vaani-glass space-y-4 rounded-2xl border p-5"
        style={{
          borderColor: "var(--border-subtle)",
        }}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="grid gap-2.5 sm:grid-cols-5">
          <input
            type="text"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Preferred spelling (e.g. Vaani)"
            className="rounded-lg border px-3 py-2 text-xs outline-none focus:border-[var(--accent)] sm:col-span-2"
            style={{
              backgroundColor: "var(--surface-2)",
              borderColor: "var(--border-subtle)",
              color: "var(--text)",
            }}
          />
          <input
            type="text"
            value={variantsInput}
            onChange={(e) => setVariantsInput(e.target.value)}
            placeholder="Misheard variants (comma separated)"
            className="rounded-lg border px-3 py-2 text-xs outline-none focus:border-[var(--accent)] sm:col-span-2"
            style={{
              backgroundColor: "var(--surface-2)",
              borderColor: "var(--border-subtle)",
              color: "var(--text)",
            }}
          />
          <Button type="submit" disabled={saving || !term.trim()} className="h-9">
            <Plus className="h-4 w-4" strokeWidth={1.5} /> Add word
          </Button>
        </form>

        {entries.length === 0 ? (
          <div className="flex flex-col items-center py-8 text-center">
            <BookText className="mb-2 h-6 w-6 opacity-50" strokeWidth={1.5} style={{ color: "var(--muted)" }} />
            <p className="text-xs" style={{ color: "var(--muted)" }}>
              No custom words yet. Add names, technical terms, or edit a sentence in History to
              teach Vaani automatically.
            </p>
          </div>
        ) : filteredEntries.length === 0 ? (
          <p className="py-4 text-center text-xs" style={{ color: "var(--muted)" }}>
            No dictionary words match &ldquo;{searchQuery}&rdquo;
          </p>
        ) : (
          <div className="flex flex-wrap gap-2 pt-1">
            {filteredEntries.map((entry, idx) => (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...SPRING_SMOOTH, delay: Math.min(idx * 0.02, 0.12) }}
                className="inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs"
                style={{
                  backgroundColor: "var(--surface-2)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <span className="font-medium">{entry.term}</span>
                {entry.autoLearned && (
                  <span
                    className="font-mono-key text-[11px]"
                    style={{ color: "var(--muted)" }}
                  >
                    learned
                  </span>
                )}
                {entry.spokenVariants.length > 0 && (
                  <span className="text-xs" style={{ color: "var(--muted)" }}>
                    ← {entry.spokenVariants.join(", ")}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void onDelete(entry.id)}
                  aria-label={`Remove ${entry.term}`}
                  className="cursor-pointer rounded-md p-1 opacity-60 [transition:opacity_150ms_ease,color_150ms_ease,background-color_150ms_ease,transform_140ms_ease] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)] hover:opacity-100 active:scale-95"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              </motion.div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
