import { useState } from "react";
import { Check, Copy, History, Trash2 } from "lucide-react";
import type { DictationHistoryEntry } from "@flow/core";

interface HistoryPanelProps {
  entries: DictationHistoryEntry[];
  onDelete: (id: string) => Promise<void>;
  onClear: () => Promise<void>;
}

export function HistoryPanel({ entries, onDelete, onClear }: HistoryPanelProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function handleCopy(entry: DictationHistoryEntry) {
    await navigator.clipboard.writeText(entry.finalText);
    setCopiedId(entry.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === entry.id ? null : prev)), 1400);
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
          {entries.slice(0, 10).map((entry) => (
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
                    {entry.outputLanguage.toUpperCase()} ({entry.outputScript}) • {entry.writingStyle}
                  </span>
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
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
