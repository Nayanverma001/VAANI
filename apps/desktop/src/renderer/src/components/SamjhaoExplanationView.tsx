import type { ExplainTurn } from "@flow/core";
import { parseSamjhaoAnswer } from "./samjhao-format.js";

interface SamjhaoExplanationViewProps {
  answer: string;
  turns: readonly ExplainTurn[];
  streaming: boolean;
  truncated?: boolean;
  truncationNotice?: string;
  fallbackNotice?: string;
  compact?: boolean;
}

/**
 * Shared structured renderer for Samjhao answers used identically by the floating overlay
 * and the in-app Samjhao playground — crisp thin dividers, zero nested cards.
 */
export function SamjhaoExplanationView({
  answer,
  turns,
  streaming,
  truncated = false,
  truncationNotice,
  fallbackNotice,
  compact = false,
}: SamjhaoExplanationViewProps) {
  const parsed = parseSamjhaoAnswer(answer);
  const priorTurns = turns.filter((turn) => Boolean(turn.question));
  const recentPrior = priorTurns.slice(0, compact ? 1 : 3);

  return (
    <div
      className="space-y-2.5 tracking-normal select-text"
      style={{
        fontFamily:
          '"Instrument Sans", "Noto Sans Devanagari", "Noto Sans Tamil", sans-serif',
      }}
    >
      {(truncated && truncationNotice) || fallbackNotice ? (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]" style={{ color: "var(--muted)" }}>
          {truncated && truncationNotice && (
            <span
              className="rounded-md border px-2 py-0.5"
              style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--surface-2)" }}
            >
              {truncationNotice}
            </span>
          )}
          {fallbackNotice && (
            <span
              className="rounded-md border px-2 py-0.5"
              style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--surface-2)" }}
            >
              {fallbackNotice}
            </span>
          )}
        </div>
      ) : null}

      {recentPrior.length > 0 && turns.length > 1 && (
        <div
          className="space-y-1.5 border-b pb-2 text-[11px]"
          style={{ borderColor: "var(--border-subtle)", color: "var(--muted)" }}
        >
          {turns
            .filter((t) => Boolean(t.question))
            .slice(-2, -1)
            .map((turn, idx) => (
              <div key={`${turn.question}-${idx}`} className="truncate opacity-80">
                <span className="font-medium" style={{ color: "var(--text)" }}>
                  Follow-up:
                </span>{" "}
                {turn.question}
              </div>
            ))}
        </div>
      )}

      {parsed.matlab && (
        <p
          className={`whitespace-pre-wrap leading-relaxed ${
            compact ? "text-[13px]" : "text-sm"
          }`}
          style={{ color: "var(--text)" }}
        >
          {parsed.matlab}
          {streaming && (
            <span
              aria-hidden="true"
              className="ml-1 inline-block h-3.5 w-1.5 animate-pulse rounded-xs align-middle"
              style={{ backgroundColor: "var(--accent)" }}
            />
          )}
        </p>
      )}

      {!parsed.matlab && streaming && (
        <div className="flex items-center gap-2 text-xs" style={{ color: "var(--muted)" }}>
          <span
            className="h-2 w-2 animate-pulse rounded-full"
            style={{ backgroundColor: "var(--accent)" }}
          />
          Samjha raha hoon...
        </div>
      )}

      {parsed.words.length > 0 && (
        <div
          className="space-y-1 border-t pt-2"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div
            className="text-[10px] font-semibold tracking-wide uppercase"
            style={{ color: "var(--muted)" }}
          >
            Mushkil words
          </div>
          <ul className="space-y-1 text-xs leading-snug">
            {parsed.words.map((item, idx) => (
              <li key={`${item.term}-${idx}`} className="flex gap-1.5">
                <span style={{ color: "var(--accent)" }}>&bull;</span>
                <span>
                  <span className="font-medium" style={{ color: "var(--text)" }}>
                    {item.term}
                  </span>
                  {item.meaning ? (
                    <span style={{ color: "var(--muted)" }}> &mdash; {item.meaning}</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(parsed.tone || parsed.disclaimer) && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-[11px]"
          style={{ borderColor: "var(--border-subtle)", color: "var(--muted)" }}
        >
          {parsed.tone && (
            <span>
              <span className="font-medium" style={{ color: "var(--text)" }}>
                Tone:
              </span>{" "}
              {parsed.tone}
            </span>
          )}
          {parsed.disclaimer && (
            <span className="italic opacity-90">{parsed.disclaimer}</span>
          )}
        </div>
      )}
    </div>
  );
}
