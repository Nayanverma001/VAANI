import { useEffect, useState } from "react";
import type { BackgroundStyle, FontStyle, OrbStyle, ThemeMode } from "@flow/core";
import { DEFAULT_APP_SETTINGS, normalizeHexColor } from "@flow/core";

export type ResolvedTheme = "light" | "dark";
export type ThemePresetId = "daylight" | "paper" | "ocean" | "dark";

export interface ThemePresetMeta {
  id: ThemePresetId;
  label: string;
  desc: string;
  base: ResolvedTheme;
  bgHex: string;
  surfaceHex: string;
  surface2Hex: string;
  textHex: string;
  mutedHex: string;
  recommendedAccent: string;
}

export const THEME_PRESETS: readonly ThemePresetMeta[] = [
  {
    id: "daylight",
    label: "Arctic Daylight",
    desc: "Airy crisp white-slate canvas",
    base: "light",
    bgHex: "#eef3fa",
    surfaceHex: "#ffffff",
    surface2Hex: "#e4ecf7",
    textHex: "#0f172a",
    mutedHex: "#475569",
    recommendedAccent: "#2563eb",
  },
  {
    id: "paper",
    label: "Warm Cream",
    desc: "Soft ivory paper & amber warmth",
    base: "light",
    bgHex: "#f5efe6",
    surfaceHex: "#fffcf7",
    surface2Hex: "#ebe2d5",
    textHex: "#1c1917",
    mutedHex: "#6b6258",
    recommendedAccent: "#d97706",
  },
  {
    id: "ocean",
    label: "Ocean Mist",
    desc: "Calm deep twilight sapphire-slate",
    base: "dark",
    bgHex: "#0b1623",
    surfaceHex: "#102032",
    surface2Hex: "#172c42",
    textHex: "#f0f7ff",
    mutedHex: "#93b0cf",
    recommendedAccent: "#0ea5e9",
  },
  {
    id: "dark",
    label: "Obsidian Night",
    desc: "Deep carbon obsidian backdrop",
    base: "dark",
    bgHex: "#07080c",
    surfaceHex: "#0f1016",
    surface2Hex: "#181a24",
    textHex: "#f4f4f5",
    mutedHex: "#9ca3af",
    recommendedAccent: "#6366f1",
  },
];

export const ACCENT_PRESETS: ReadonlyArray<{ label: string; hex: string }> = [
  { label: "Sapphire", hex: "#2563eb" },
  { label: "Arctic Sky", hex: "#0ea5e9" },
  { label: "Mint", hex: "#059669" },
  { label: "Indigo", hex: "#6366f1" },
  { label: "Saffron", hex: "#d97706" },
  { label: "Orchid", hex: "#9333ea" },
  { label: "Crimson", hex: "#e11d48" },
];

export const BACKGROUND_PRESETS: ReadonlyArray<{
  id: BackgroundStyle;
  label: string;
  desc: string;
}> = [
  {
    id: "shape-waves",
    label: "Shape Waves",
    desc: "Interactive Vaani geometric ripples",
  },
  {
    id: "soft-aurora",
    label: "Soft Aurora",
    desc: "Calm flowing northern haze",
  },
  {
    id: "lightfall",
    label: "Lightfall Warp",
    desc: "Streaking tunnel of drifting trails",
  },
  {
    id: "galaxy",
    label: "Star Burst",
    desc: "Twinkling depth-parallax starfield",
  },
  {
    id: "gradient-ascii",
    label: "Glyph Orb",
    desc: "Banded ASCII eclipse character field",
  },
  {
    id: "minimal",
    label: "Clean Canvas",
    desc: "Calm matte surface, zero shaders",
  },
  {
    id: "custom",
    label: "Custom Wallpaper",
    desc: "Your own uploaded image backdrop",
  },
];

export const FONT_PRESETS: ReadonlyArray<{
  id: FontStyle;
  label: string;
  desc: string;
  displaySampleFont: string;
  bodySampleFont: string;
}> = [
  {
    id: "signature",
    label: "Eleven & Lobster",
    desc: "Retro sculpted headings + script body",
    displaySampleFont: '"Eleven Twenty", "Bricolage Grotesque", sans-serif',
    bodySampleFont: '"Lobster", "Instrument Sans", sans-serif',
  },
  {
    id: "modern",
    label: "Instrument Studio",
    desc: "Clean high-legibility neo-grotesque",
    displaySampleFont: '"Bricolage Grotesque", "Instrument Sans", sans-serif',
    bodySampleFont: '"Instrument Sans", sans-serif',
  },
  {
    id: "editorial",
    label: "Playfair Serif",
    desc: "Bookish literary serif headings",
    displaySampleFont: '"Playfair Display", Georgia, serif',
    bodySampleFont: '"Instrument Sans", sans-serif',
  },
  {
    id: "tech",
    label: "Space Grotesk",
    desc: "Crisp Swiss technical monospace feel",
    displaySampleFont: '"Space Grotesk", sans-serif',
    bodySampleFont: '"Space Grotesk", sans-serif',
  },
  {
    id: "expressive",
    label: "Syne Kinetic",
    desc: "Wide architectural gallery display",
    displaySampleFont: '"Syne", sans-serif',
    bodySampleFont: '"Instrument Sans", sans-serif',
  },
  {
    id: "nightshade",
    label: "Jim Nightshade",
    desc: "Dramatic inked calligraphy + crisp UI",
    displaySampleFont: '"Jim Nightshade", Georgia, serif',
    bodySampleFont: '"Instrument Sans", sans-serif',
  },
  {
    id: "handwritten",
    label: "Edu Hand",
    desc: "Warm flowing classroom penmanship",
    displaySampleFont: '"Edu VIC WA NT Hand", cursive, sans-serif',
    bodySampleFont: '"Edu VIC WA NT Hand", sans-serif',
  },
  {
    id: "story",
    label: "Story Script",
    desc: "Friendly rounded brush script lettering",
    displaySampleFont: '"Story Script", cursive, serif',
    bodySampleFont: '"Story Script", sans-serif',
  },
  {
    id: "custom",
    label: "Custom Font",
    desc: "Your uploaded TTF / OTF / WOFF2 font",
    displaySampleFont: '"VaaniCustom", "Instrument Sans", sans-serif',
    bodySampleFont: '"VaaniCustom", "Instrument Sans", sans-serif',
  },
];

let loadedCustomFontUrl: string | null = null;

export async function loadCustomFontFace(fontUrl: string | undefined): Promise<void> {
  if (typeof document === "undefined" || !fontUrl || fontUrl === loadedCustomFontUrl) {
    return;
  }
  try {
    const face = new FontFace("VaaniCustom", `url("${fontUrl}")`);
    await face.load();
    for (const existing of [...document.fonts]) {
      if (existing.family === "VaaniCustom" || existing.family === '"VaaniCustom"') {
        document.fonts.delete(existing);
      }
    }
    document.fonts.add(face);
    loadedCustomFontUrl = fontUrl;
  } catch {
    // Keep fallback sans font cleanly if file is unreadable
  }
}

export function getFontDisplayFamily(fontStyle: FontStyle): string {
  return (
    FONT_PRESETS.find((item) => item.id === fontStyle)?.displaySampleFont ??
    FONT_PRESETS[0]!.displaySampleFont
  );
}

export const ORB_PRESETS: ReadonlyArray<{
  id: OrbStyle;
  label: string;
  desc: string;
}> = [
  {
    id: "aura",
    label: "Aura Ring",
    desc: "Harmonic liquid ring pulsing to speech",
  },
  {
    id: "wireframe",
    label: "Wireframe Ball",
    desc: "Interactive 3D geodesic sphere — drag to spin",
  },
  {
    id: "fog",
    label: "Fog Sphere",
    desc: "Swirling volumetric mist orb in accent hues",
  },
];

export function getThemePresetMeta(presetId: ThemePresetId): ThemePresetMeta {
  return THEME_PRESETS.find((item) => item.id === presetId) ?? THEME_PRESETS[0]!;
}

export function resolveThemePreset(
  theme: ThemeMode,
  prefersDark = typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches
): ThemePresetId {
  if (theme === "system") return prefersDark ? "ocean" : "daylight";
  if (theme === "light") return "daylight";
  if (theme === "daylight" || theme === "paper" || theme === "ocean" || theme === "dark") {
    return theme;
  }
  return "daylight";
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = normalizeHexColor(hex).slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${[clampByte(r), clampByte(g), clampByte(b)]
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("")}`;
}

export function mixHex(hexA: string, hexB: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(hexA);
  const [br, bg, bb] = hexToRgb(hexB);
  const ratio = Math.max(0, Math.min(1, t));
  return rgbToHex(ar + (br - ar) * ratio, ag + (bg - ag) * ratio, ab + (bb - ab) * ratio);
}

/**
 * Picks a distinct secondary harmonic hue for active listening waveforms so listening states
 * read clearly even when the user's primary accent is blue, green, amber, or rose.
 */
function deriveListeningSecondary(accentHex: string, isDark: boolean): string {
  const [r, g, b] = hexToRgb(accentHex);
  const blueDominant = b > r + 40 && b >= g;
  if (blueDominant) {
    return isDark ? "#2dd4bf" : "#0d9488";
  }
  return isDark ? "#38bdf8" : "#0284c7";
}

export interface ResolvedAppearance {
  base: ResolvedTheme;
  preset: ThemePresetId;
  meta: ThemePresetMeta;
  accentColor: string;
  accentLight: string;
  accentDark: string;
  accent2: string;
}

export function applyDocumentAppearance(
  presetId: ThemePresetId,
  rawAccentColor: string,
  fontStyle: FontStyle = DEFAULT_APP_SETTINGS.fontStyle,
  customFontTarget: "display" | "all" = "display"
): ResolvedAppearance {
  const meta = getThemePresetMeta(presetId);
  const isDark = meta.base === "dark";
  const accentColor = normalizeHexColor(rawAccentColor, DEFAULT_APP_SETTINGS.accentColor);
  const [r, g, b] = hexToRgb(accentColor);
  const accentLight = mixHex(accentColor, "#ffffff", 0.24);
  const accentDark = mixHex(accentColor, "#000000", 0.24);
  const accent2 = deriveListeningSecondary(accentColor, isDark);
  const [r2, g2, b2] = hexToRgb(accent2);

  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.dataset.theme = meta.base;
    root.dataset.themePreset = presetId;
    root.dataset.accent = accentColor;
    root.dataset.font = fontStyle;
    root.dataset.fontTarget = customFontTarget;
    root.style.setProperty("--accent", accentColor);
    root.style.setProperty("--accent-light", accentLight);
    root.style.setProperty("--accent-dark", accentDark);
    root.style.setProperty("--accent-soft", `rgba(${r}, ${g}, ${b}, ${isDark ? 0.18 : 0.12})`);
    root.style.setProperty("--accent-glow", `rgba(${r}, ${g}, ${b}, ${isDark ? 0.44 : 0.28})`);
    root.style.setProperty("--accent-2", accent2);
    root.style.setProperty("--accent-2-soft", `rgba(${r2}, ${g2}, ${b2}, ${isDark ? 0.2 : 0.14})`);
    root.style.setProperty("--ring", accentColor);
  }

  return {
    base: meta.base,
    preset: presetId,
    meta,
    accentColor,
    accentLight,
    accentDark,
    accent2,
  };
}

export function readDocumentTheme(): ResolvedTheme {
  if (typeof document === "undefined") return "light";
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function readDocumentAppearance(): ResolvedAppearance {
  if (typeof document === "undefined") {
    const meta = getThemePresetMeta("daylight");
    return {
      base: "light",
      preset: "daylight",
      meta,
      accentColor: DEFAULT_APP_SETTINGS.accentColor,
      accentLight: mixHex(DEFAULT_APP_SETTINGS.accentColor, "#ffffff", 0.24),
      accentDark: mixHex(DEFAULT_APP_SETTINGS.accentColor, "#000000", 0.24),
      accent2: "#0d9488",
    };
  }
  const root = document.documentElement;
  const rawPreset = root.dataset.themePreset as ThemePresetId | undefined;
  const preset: ThemePresetId =
    rawPreset === "daylight" || rawPreset === "paper" || rawPreset === "ocean" || rawPreset === "dark"
      ? rawPreset
      : root.dataset.theme === "dark"
        ? "dark"
        : "daylight";
  const meta = getThemePresetMeta(preset);
  const accentColor = normalizeHexColor(
    root.dataset.accent || root.style.getPropertyValue("--accent"),
    DEFAULT_APP_SETTINGS.accentColor
  );
  const accentLight = mixHex(accentColor, "#ffffff", 0.24);
  const accentDark = mixHex(accentColor, "#000000", 0.24);
  const accent2 = deriveListeningSecondary(accentColor, meta.base === "dark");
  return {
    base: meta.base,
    preset,
    meta,
    accentColor,
    accentLight,
    accentDark,
    accent2,
  };
}

export function useResolvedTheme(): ResolvedTheme {
  const [theme, setTheme] = useState<ResolvedTheme>(readDocumentTheme);

  useEffect(() => {
    setTheme(readDocumentTheme());
    const observer = new MutationObserver(() => {
      setTheme(readDocumentTheme());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-theme-preset", "class"],
    });
    return () => observer.disconnect();
  }, []);

  return theme;
}

export function useResolvedAppearance(): ResolvedAppearance {
  const [appearance, setAppearance] = useState<ResolvedAppearance>(readDocumentAppearance);

  useEffect(() => {
    setAppearance(readDocumentAppearance());
    const observer = new MutationObserver(() => {
      setAppearance(readDocumentAppearance());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-theme-preset", "data-accent", "style"],
    });
    return () => observer.disconnect();
  }, []);

  return appearance;
}
