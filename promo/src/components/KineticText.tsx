import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { COLORS, EASINGS, FONTS } from "../theme";

export interface KineticTextProps {
  /** Lines rendered intentionally (keep <= 2 lines and <= 6 words per line). */
  lines: readonly string[];
  /** Frame when entrance starts. */
  startFrame?: number;
  /** Optional frame when words blur out; omit to stay visible through scene end. */
  exitFrame?: number;
  /** Font size in pixels (recommended 96-120 for 9:16). */
  fontSize?: number;
  /** Optional word (exact match ignoring punctuation) subtly tinted amber/warm highlight. */
  accentWord?: string;
  textAlign?: "center" | "left";
}

interface WordToken {
  text: string;
  lineIndex: number;
  wordIndex: number;
}

const WORD_IN_FRAMES = 11; // ~367ms @ 30fps (matches 350-450ms target)
const WORD_OUT_FRAMES = 8; // ~267ms crisp blur-out avoiding overlap ghosting
const WORD_STAGGER = 2; // ~67ms per word
const DRIFT_PX = 8; // 6-10px vertical drift

const flattenLines = (lines: readonly string[]): WordToken[][] => {
  let running = 0;
  return lines.map((line, lineIndex) =>
    line
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((text) => ({
        text,
        lineIndex,
        wordIndex: running++,
      })),
  );
};

const stripPunctuation = (word: string): string => word.replace(/[.,!?;:'"()[\]]/g, "");

const renderLineSet = (
  lines: readonly string[],
  frame: number,
  startFrame: number,
  exitFrame: number | undefined,
  fontSize: number,
  accentWord: string | undefined,
  textAlign: "center" | "left",
): React.ReactNode => {
  const tokenLines = flattenLines(lines);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: textAlign === "center" ? "center" : "flex-start",
        gap: Math.round(fontSize * 0.08),
      }}
    >
      {tokenLines.map((tokens, lineIdx) => (
        <div
          key={`${lineIdx}-${lines[lineIdx]}`}
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: textAlign === "center" ? "center" : "flex-start",
            columnGap: Math.round(fontSize * 0.24),
            rowGap: Math.round(fontSize * 0.06),
          }}
        >
          {tokens.map((token) => {
            const wStart = startFrame + token.wordIndex * WORD_STAGGER;
            const inProgress = interpolate(frame, [wStart, wStart + WORD_IN_FRAMES], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: EASINGS.unslop,
            });

            let outProgress = 0;
            if (exitFrame !== undefined) {
              const wExit = exitFrame + token.wordIndex * WORD_STAGGER;
              outProgress = interpolate(frame, [wExit, wExit + WORD_OUT_FRAMES], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: EASINGS.inOut,
              });
            }

            const opacity = inProgress * (1 - outProgress);
            const translateY = (1 - inProgress) * DRIFT_PX - outProgress * DRIFT_PX;
            const blurPx = (1 - inProgress) * 9 + outProgress * 10;
            const isAccent =
              accentWord !== undefined &&
              stripPunctuation(token.text).toLowerCase() === stripPunctuation(accentWord).toLowerCase();

            return (
              <span
                key={`${token.wordIndex}-${token.text}`}
                style={{
                  display: "inline-block",
                  fontFamily: FONTS.display,
                  fontSize,
                  fontWeight: isAccent ? 600 : 500,
                  lineHeight: 1.06,
                  letterSpacing: "-0.032em",
                  color: isAccent ? COLORS.amberWarm : COLORS.textPrimary,
                  opacity,
                  transform: `translate3d(0, ${translateY.toFixed(2)}px, 0)`,
                  filter: blurPx > 0.15 ? `blur(${blurPx.toFixed(2)}px)` : undefined,
                  willChange: "transform, opacity, filter",
                }}
              >
                {token.text}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

export const KineticText: React.FC<KineticTextProps> = ({
  lines,
  startFrame = 0,
  exitFrame,
  fontSize = 102,
  accentWord,
  textAlign = "center",
}) => {
  const frame = useCurrentFrame();
  return <>{renderLineSet(lines, frame, startFrame, exitFrame, fontSize, accentWord, textAlign)}</>;
};

export interface KineticMorphProps {
  /** Outgoing phrase lines. */
  linesA: readonly string[];
  /** Incoming replacement phrase lines rendered in the exact same position. */
  linesB: readonly string[];
  startFrame?: number;
  /** Frame when Phrase A begins blurring away and Phrase B begins resolving in. */
  morphFrame: number;
  fontSize?: number;
  accentWordA?: string;
  accentWordB?: string;
  textAlign?: "center" | "left";
}

/**
 * Word-level morphing headline: Phrase A blurs away smoothly while Phrase B
 * fades in at the same anchor box with zero layout jump.
 */
export const KineticMorph: React.FC<KineticMorphProps> = ({
  linesA,
  linesB,
  startFrame = 6,
  morphFrame,
  fontSize = 102,
  accentWordA,
  accentWordB,
  textAlign = "center",
}) => {
  const frame = useCurrentFrame();
  // Hand off cleanly word-by-word right as each outgoing word dissolves out.
  const incomingStart = morphFrame + WORD_OUT_FRAMES - 1;

  return (
    <div style={{ position: "relative", display: "grid", placeItems: "center", width: "100%" }}>
      <div style={{ gridArea: "1 / 1", width: "100%" }}>
        {renderLineSet(linesA, frame, startFrame, morphFrame, fontSize, accentWordA, textAlign)}
      </div>
      <div style={{ gridArea: "1 / 1", width: "100%" }}>
        {renderLineSet(linesB, frame, incomingStart, undefined, fontSize, accentWordB, textAlign)}
      </div>
    </div>
  );
};
