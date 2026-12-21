import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

/**
 * Preload all self-hosted OFL fonts before frame 0 renders so Latin, Devanagari,
 * and Tamil glyphs rasterize cleanly in headless Chromium without external network calls.
 */
const fontDescriptors = [
  { family: "Instrument Sans", file: "instrument-sans-latin-400-normal.woff2", weight: "400" },
  { family: "Instrument Sans", file: "instrument-sans-latin-500-normal.woff2", weight: "500" },
  { family: "Instrument Sans", file: "instrument-sans-latin-600-normal.woff2", weight: "600" },
  { family: "Instrument Sans", file: "instrument-sans-latin-700-normal.woff2", weight: "700" },
  {
    family: "Noto Sans Devanagari",
    file: "noto-sans-devanagari-devanagari-400-normal.woff2",
    weight: "400",
    unicodeRange: "U+0900-097F, U+1CD0-1CF9, U+200C-200D, U+20A8, U+20B9, U+25CC, U+A830-A839, U+A8E0-A8FF",
  },
  {
    family: "Noto Sans Devanagari",
    file: "noto-sans-devanagari-devanagari-600-normal.woff2",
    weight: "600",
    unicodeRange: "U+0900-097F, U+1CD0-1CF9, U+200C-200D, U+20A8, U+20B9, U+25CC, U+A830-A839, U+A8E0-A8FF",
  },
  {
    family: "Noto Sans Tamil",
    file: "noto-sans-tamil-tamil-400-normal.woff2",
    weight: "400",
    unicodeRange: "U+0B80-0BFF, U+200C-200D, U+25CC",
  },
] as const;

let loadPromise: Promise<void> | null = null;

export const ensurePromoFonts = (): Promise<void> => {
  if (!loadPromise) {
    loadPromise = Promise.all(
      fontDescriptors.map((font) =>
        loadFont({
          family: font.family,
          url: staticFile(`fonts/${font.file}`),
          weight: font.weight,
          style: "normal",
          format: "woff2",
          ...("unicodeRange" in font ? { unicodeRange: font.unicodeRange } : {}),
        }),
      ),
    ).then(() => undefined);
  }
  return loadPromise;
};
