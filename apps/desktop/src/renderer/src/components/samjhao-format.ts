export interface SamjhaoWordItem {
  term: string;
  meaning: string;
}

export interface ParsedSamjhaoAnswer {
  matlab: string;
  words: SamjhaoWordItem[];
  tone?: string;
  disclaimer?: string;
}

const MATLAB_PREFIX_RE = /^matlab\s*:\s*/i;
const WORDS_HEADER_RE = /^mushkil\s*words\s*:\s*(.*)$/i;
const TONE_PREFIX_RE = /^tone\s*:\s*(.+)$/i;
const DISCLAIMER_RE = /yeh\s+sirf\s+samajhne\s+ke\s+liye\s+hai/i;
const BULLET_RE = /^[-*•]\s*(.+)$/;

function parseWordItem(line: string): SamjhaoWordItem {
  const cleaned = line.replace(BULLET_RE, "$1").trim();
  const dashSplit = cleaned.split(/\s+[—–-]\s+/);
  if (dashSplit.length >= 2) {
    return {
      term: dashSplit[0]!.trim(),
      meaning: dashSplit.slice(1).join(" — ").trim(),
    };
  }
  const colonIdx = cleaned.indexOf(":");
  if (colonIdx > 0) {
    return {
      term: cleaned.slice(0, colonIdx).trim(),
      meaning: cleaned.slice(colonIdx + 1).trim(),
    };
  }
  return { term: cleaned, meaning: "" };
}

/**
 * Splits structured Samjhao output into crisp scannable sections (meaning, words, tone, disclaimer)
 * while tolerating incomplete lines cleanly during live token streaming.
 */
export function parseSamjhaoAnswer(rawText: string): ParsedSamjhaoAnswer {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { matlab: "", words: [] };
  }

  const lines = trimmed.split(/\r?\n/);
  const matlabLines: string[] = [];
  const words: SamjhaoWordItem[] = [];
  let tone: string | undefined;
  let disclaimer: string | undefined;
  let section: "body" | "words" = "body";

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (DISCLAIMER_RE.test(line)) {
      disclaimer = line;
      section = "body";
      continue;
    }

    const toneMatch = TONE_PREFIX_RE.exec(line);
    if (toneMatch) {
      tone = toneMatch[1]!.trim();
      section = "body";
      continue;
    }

    const wordsMatch = WORDS_HEADER_RE.exec(line);
    if (wordsMatch) {
      section = "words";
      const inlineRest = wordsMatch[1]!.trim();
      if (inlineRest) {
        words.push(parseWordItem(inlineRest));
      }
      continue;
    }

    if (MATLAB_PREFIX_RE.test(line)) {
      section = "body";
      const rest = line.replace(MATLAB_PREFIX_RE, "").trim();
      if (rest) {
        matlabLines.push(rest);
      }
      continue;
    }

    if (section === "words" || BULLET_RE.test(line)) {
      if (section === "words") {
        words.push(parseWordItem(line));
        continue;
      }
    }

    matlabLines.push(line);
  }

  const matlab = matlabLines.join("\n").trim();
  return {
    matlab: matlab || (words.length === 0 && !tone ? trimmed : ""),
    words,
    ...(tone ? { tone } : {}),
    ...(disclaimer ? { disclaimer } : {}),
  };
}
