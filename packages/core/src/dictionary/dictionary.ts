/**
 * A custom word, name, brand, or technical term saved in the user's personal dictionary.
 */
export interface DictionaryEntry {
  id: string;
  /** Exact preferred spelling and capitalization (for example "Antigravity" or "Nayan"). */
  term: string;
  /** Optional misheard/alternate forms that should always map to `term`. */
  spokenVariants: string[];
  /** True when learned automatically from a user edit in History. */
  autoLearned: boolean;
  createdAt: string;
}

export interface NewDictionaryEntry {
  term: string;
  spokenVariants?: string[];
  autoLearned?: boolean;
}

/**
 * Builds a deduplicated list of preferred terms to inject into speech & text prompts.
 */
export function buildKeytermsList(
  entries: readonly DictionaryEntry[],
  maxTerms = 50
): string[] {
  const seen = new Set<string>();
  const terms: string[] = [];

  for (const entry of entries) {
    const clean = entry.term.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    terms.push(clean);
    if (terms.length >= maxTerms) break;
  }

  return terms;
}

/**
 * Enforces personal dictionary spellings deterministically after model output.
 * Longer phrases run first so multi-word names are not partially replaced.
 */
export function applyDictionaryReplacements(
  text: string,
  entries: readonly DictionaryEntry[]
): string {
  if (!text || entries.length === 0) {
    return text;
  }

  const rules: Array<{ match: string; replacement: string }> = [];

  for (const entry of entries) {
    const preferred = entry.term.trim();
    if (!preferred) continue;

    rules.push({ match: preferred, replacement: preferred });
    for (const variant of entry.spokenVariants) {
      const cleanVariant = variant.trim();
      if (cleanVariant && cleanVariant.toLowerCase() !== preferred.toLowerCase()) {
        rules.push({ match: cleanVariant, replacement: preferred });
      }
    }
  }

  rules.sort((a, b) => b.match.length - a.match.length);

  let output = text;
  for (const rule of rules) {
    const escaped = escapeRegExp(rule.match);
    // Use Unicode letter/digit boundaries so "ai" does not replace inside "chair" or "main"
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`, "giu");
    output = output.replace(pattern, rule.replacement);
  }

  return output;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
