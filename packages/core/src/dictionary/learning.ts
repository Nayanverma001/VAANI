export interface DictionarySuggestion {
  /** Preferred spelling taken from the user's edited text. */
  term: string;
  /** Misheard/previous form(s) from the original dictation text. */
  spokenVariants: string[];
}

interface AlignOp {
  type: "equal" | "replace" | "insert" | "delete";
  orig?: string;
  edit?: string;
}

const WORD_TOKEN_REGEX = /[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu;
const MAX_ALIGN_TOKENS = 220;

/**
 * Extracts word-level tokens (supporting Latin, Indic combining marks, digits, and hyphenated/apostrophe words).
 */
export function tokenizeWords(text: string): string[] {
  if (!text) return [];
  return text.match(WORD_TOKEN_REGEX) ?? [];
}

/**
 * Computes conservative dictionary learning suggestions when a user edits a transcript in History.
 * Focuses on localized 1-3 word replacements (spelling, casing, proper nouns, domain jargon)
 * and ignores sweeping full-sentence rewrites.
 */
export function extractDictionarySuggestions(
  originalText: string,
  editedText: string
): DictionarySuggestion[] {
  const origClean = originalText.trim();
  const editClean = editedText.trim();
  if (!origClean || !editClean || origClean === editClean) {
    return [];
  }

  const origTokens = tokenizeWords(origClean);
  const editTokens = tokenizeWords(editClean);
  if (
    origTokens.length === 0 ||
    editTokens.length === 0 ||
    origTokens.length > MAX_ALIGN_TOKENS ||
    editTokens.length > MAX_ALIGN_TOKENS
  ) {
    return [];
  }

  const ops = alignTokens(origTokens, editTokens);
  const changedCount = ops.filter((op) => op.type !== "equal").length;
  const maxLen = Math.max(origTokens.length, editTokens.length);

  // Skip whole-sentence rewrites where most tokens changed
  if (maxLen >= 6 && changedCount / maxLen > 0.65) {
    return [];
  }

  const suggestionsByKey = new Map<string, DictionarySuggestion>();

  let i = 0;
  while (i < ops.length) {
    const current = ops[i];
    if (!current || current.type === "equal") {
      i += 1;
      continue;
    }

    const origSlice: string[] = [];
    const editSlice: string[] = [];
    while (i < ops.length) {
      const step = ops[i];
      if (!step || step.type === "equal") break;
      if (step.orig !== undefined) origSlice.push(step.orig);
      if (step.edit !== undefined) editSlice.push(step.edit);
      i += 1;
    }

    // Only learn concrete replacements (both sides non-empty and short phrase <= 3 words)
    if (
      origSlice.length === 0 ||
      editSlice.length === 0 ||
      origSlice.length > 3 ||
      editSlice.length > 3
    ) {
      continue;
    }

    const origPhrase = origSlice.join(" ");
    const editPhrase = editSlice.join(" ");
    if (origPhrase === editPhrase) {
      continue;
    }

    const key = editPhrase.toLowerCase();
    const existing = suggestionsByKey.get(key);
    const addVariant =
      origPhrase.toLowerCase() !== editPhrase.toLowerCase() ? origPhrase : undefined;

    if (existing) {
      if (
        addVariant &&
        !existing.spokenVariants.some((v) => v.toLowerCase() === addVariant.toLowerCase())
      ) {
        existing.spokenVariants.push(addVariant);
      }
    } else {
      suggestionsByKey.set(key, {
        term: editPhrase,
        spokenVariants: addVariant ? [addVariant] : [],
      });
    }
  }

  return Array.from(suggestionsByKey.values());
}

function alignTokens(orig: readonly string[], edit: readonly string[]): AlignOp[] {
  const m = orig.length;
  const n = edit.length;
  const cols = n + 1;
  const dp = new Float64Array((m + 1) * cols);

  const get = (r: number, c: number): number => dp[r * cols + c] ?? 0;
  const set = (r: number, c: number, val: number): void => {
    dp[r * cols + c] = val;
  };

  for (let i = 1; i <= m; i += 1) set(i, 0, i);
  for (let j = 1; j <= n; j += 1) set(0, j, j);

  for (let i = 1; i <= m; i += 1) {
    const oToken = orig[i - 1] ?? "";
    for (let j = 1; j <= n; j += 1) {
      const eToken = edit[j - 1] ?? "";
      if (oToken === eToken) {
        set(i, j, get(i - 1, j - 1));
      } else {
        // Slightly prefer case-only substitutions so alignment stays crisp
        const subCost = oToken.toLowerCase() === eToken.toLowerCase() ? 0.5 : 1;
        set(i, j, Math.min(get(i - 1, j - 1) + subCost, get(i - 1, j) + 1, get(i, j - 1) + 1));
      }
    }
  }

  const ops: AlignOp[] = [];
  let i = m;
  let j = n;

  while (i > 0 || j > 0) {
    const oToken = i > 0 ? (orig[i - 1] ?? "") : "";
    const eToken = j > 0 ? (edit[j - 1] ?? "") : "";

    if (i > 0 && j > 0 && oToken === eToken) {
      ops.push({ type: "equal", orig: oToken, edit: eToken });
      i -= 1;
      j -= 1;
      continue;
    }

    const subCost =
      i > 0 && j > 0
        ? oToken.toLowerCase() === eToken.toLowerCase()
          ? 0.5
          : 1
        : Number.POSITIVE_INFINITY;

    if (i > 0 && j > 0 && get(i, j) === get(i - 1, j - 1) + subCost) {
      ops.push({ type: "replace", orig: oToken, edit: eToken });
      i -= 1;
      j -= 1;
    } else if (i > 0 && get(i, j) === get(i - 1, j) + 1) {
      ops.push({ type: "delete", orig: oToken });
      i -= 1;
    } else {
      ops.push({ type: "insert", edit: eToken });
      j -= 1;
    }
  }

  ops.reverse();
  return ops;
}
