import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { COLORS, EASINGS, FONTS } from "../theme";

export type LanguageSample = {
  id: string;
  pair: string;
  scriptBadge: string;
  nativeLine: string;
  scriptFont: "devanagari" | "tamil" | "display";
  outputLine: string;
};

export const LANGUAGE_SAMPLES: readonly LanguageSample[] = [
  {
    id: "hi-en",
    pair: "हिन्दी → English",
    scriptBadge: "Clean English",
    nativeLine: "कल सुबह दस बजे मीटिंग रखते हैं",
    scriptFont: "devanagari",
    outputLine: "Let's schedule the meeting for 10 AM tomorrow.",
  },
  {
    id: "ta-hinglish",
    pair: "தமிழ் → Hinglish",
    scriptBadge: "Roman Script",
    nativeLine: "நாளை காலை பத்து மணிக்கு பேசலாம்",
    scriptFont: "tamil",
    outputLine: "Kal subah 10 baje call par baat karte hain.",
  },
  {
    id: "mr-en",
    pair: "मराठी → English",
    scriptBadge: "Formal",
    nativeLine: "कृपया अहवाल आज संध्याकाळी पाठवा",
    scriptFont: "devanagari",
    outputLine: "Please send the updated report this evening.",
  },
];

export type LanguageChipsProps = {
  activeIndex: number;
};

export const LanguageChips: React.FC<LanguageChipsProps> = ({ activeIndex }) => {
  const frame = useCurrentFrame();
  const entry = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASINGS.smoothOut,
  });

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: 12,
        opacity: entry,
      }}
    >
      {LANGUAGE_SAMPLES.map((item, idx) => {
        const active = idx === activeIndex;
        return (
          <div
            key={item.id}
            style={{
              padding: "10px 20px",
              borderRadius: 999,
              backgroundColor: active ? "rgba(225, 29, 72, 0.18)" : "rgba(26, 22, 20, 0.72)",
              border: `1px solid ${active ? COLORS.borderAccent : COLORS.borderSubtle}`,
              boxShadow: active ? "0 10px 28px rgba(225, 29, 72, 0.2)" : undefined,
              fontFamily:
                item.scriptFont === "tamil"
                  ? FONTS.tamil
                  : item.scriptFont === "devanagari"
                    ? FONTS.devanagari
                    : FONTS.display,
              fontSize: 23,
              fontWeight: active ? 600 : 500,
              color: active ? COLORS.textPrimary : COLORS.textSecondary,
              transform: `scale(${active ? 1.03 : 0.98})`,
            }}
          >
            {item.pair}
          </div>
        );
      })}
    </div>
  );
};
