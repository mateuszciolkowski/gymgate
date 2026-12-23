/**
 * "Własny" theme (ADR 033): the user picks dark or light, an accent from `CUSTOM_ACCENTS` and whether the
 * background takes a hint of the accent; every colour token is derived here, readable by construction
 * (text, muted text and accent text reach 4.5:1 on bg, surface and surface2; button labels 4.5:1 on the
 * accent). Shadows and shape stay those of the classic theme of the same mode.
 * Same file in frontend/src/utils/customTheme.ts; fixture `shared/parity/customTheme.json`.
 */

export interface CustomThemeSettings {
  mode: "dark" | "light";
  /** One of `CUSTOM_ACCENTS` (any #RRGGBB works). */
  accent: string;
  /** The background and surfaces take a hint of the accent's hue. */
  tinted: boolean;
}

export const CUSTOM_ACCENTS = [
  { hex: "#14BF88", label: "Szmaragd" },
  { hex: "#84CC16", label: "Limonka" },
  { hex: "#22D3EE", label: "Cyjan" },
  { hex: "#4B9BFF", label: "Błękit" },
  { hex: "#6366F1", label: "Indygo" },
  { hex: "#8B5CF6", label: "Fiolet" },
  { hex: "#E879F9", label: "Orchidea" },
  { hex: "#F25C9A", label: "Róż" },
  { hex: "#E5484D", label: "Czerwień" },
  { hex: "#FF7A1A", label: "Pomarańcz" },
  { hex: "#F5C518", label: "Żółty" },
  { hex: "#94A3B8", label: "Stal" },
] as const;

export const DEFAULT_CUSTOM_THEME: CustomThemeSettings = { mode: "dark", accent: "#14BF88", tinted: true };
export const CUSTOM_THEME_STORAGE_KEY = "customTheme";

/** Token names as in index.css without the `--gg-` prefix. */
export type CustomThemeColors = Record<
  | "bg" | "surface" | "surface2" | "surface3" | "border" | "border-med" | "border-strong"
  | "text" | "text-sub" | "text-muted" | "a1" | "a2" | "btn-bg" | "btn-hover" | "on-accent"
  | "tag-bg" | "tag-text" | "record-bg" | "record-text" | "medal" | "medal-bg" | "nav-bg"
  | "active-border" | "on-active" | "active-glow" | "active-bg" | "error" | "success",
  string
>;

const HEX = /^#[0-9A-Fa-f]{6}$/;

export function parseCustomTheme(raw: string | null): CustomThemeSettings {
  try {
    const p = JSON.parse(raw ?? "") as Partial<CustomThemeSettings>;
    return {
      mode: p.mode === "light" ? "light" : "dark",
      accent: typeof p.accent === "string" && HEX.test(p.accent) ? p.accent.toUpperCase() : DEFAULT_CUSTOM_THEME.accent,
      tinted: p.tinted !== false,
    };
  } catch {
    return DEFAULT_CUSTOM_THEME;
  }
}

type Rgb = [number, number, number];
const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const toHex = (c: Rgb) => "#" + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("").toUpperCase();

function toHsl([r, g, b]: Rgb): [number, number, number] {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B), min = Math.min(R, G, B), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === R ? (G - B) / d + (G < B ? 6 : 0) : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return [h * 60, s, l];
}

function hsl(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return toHex([f(0) * 255, f(8) * 255, f(4) * 255]);
}

function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const rgba = (hex: string, a: number) => `rgba(${toRgb(hex).join(", ")}, ${a})`;

/** Moves the lightness of `hex` (up when `lighter`) until it reaches `min` contrast on every one of `on`. */
function readable(hex: string, on: string[], min: number, lighter: boolean): string {
  const [h, s, l0] = toHsl(toRgb(hex));
  for (let l = l0; l >= 0 && l <= 1; l += lighter ? 0.01 : -0.01) {
    const c = hsl(h, s, l);
    if (on.every((bg) => contrast(c, bg) >= min)) return c;
  }
  return lighter ? "#FFFFFF" : "#000000";
}

export function customThemeColors({ mode, accent, tinted }: CustomThemeSettings): CustomThemeColors {
  const [h, s0] = toHsl(toRgb(accent));
  const s = tinted ? Math.min(s0, 0.35) : 0.04;
  const dark = mode === "dark";
  const [bg, surface, surface2, surface3] = dark
    ? [hsl(h, s, 0.05), hsl(h, s, 0.09), hsl(h, s, 0.13), hsl(h, s, 0.18)]
    : [hsl(h, s * 0.6, 0.96), "#FFFFFF", hsl(h, s * 0.6, 0.92), hsl(h, s * 0.6, 0.86)];
  const grounds = [bg, surface, surface2];
  const text = dark ? hsl(h, s * 0.4, 0.96) : hsl(h, s * 0.6, 0.1);
  const textSub = readable(dark ? hsl(h, s * 0.5, 0.72) : hsl(h, s * 0.5, 0.36), grounds, 4.5, dark);
  const textMuted = readable(dark ? hsl(h, s * 0.4, 0.62) : hsl(h, s * 0.4, 0.44), grounds, 4.5, dark);
  // The accent itself is the button; in a light theme it darkens until it also reads as text.
  let a1 = dark ? readable(accent, grounds, 4.5, true) : readable(accent, grounds, 4.5, false);
  const [ah, as] = toHsl(toRgb(a1));
  const darkLabel = hsl(ah, Math.min(as, 0.6), 0.06);
  // A mid-tone accent fits neither label: lighten it (dark theme) or darken it (light) until one fits.
  if (contrast(darkLabel, a1) < 4.5 && contrast("#FFFFFF", a1) < 4.5) a1 = readable(a1, dark ? [darkLabel] : ["#FFFFFF"], 4.5, dark);
  const onAccent = contrast(darkLabel, a1) >= contrast("#FFFFFF", a1) ? darkLabel : "#FFFFFF";
  const al = toHsl(toRgb(a1))[2];
  // Hover moves away from the label, so the label stays readable on it.
  const btnHover = hsl(ah, as, onAccent === "#FFFFFF" ? al - 0.06 : Math.min(0.95, al + 0.06));
  const a2 = dark ? readable(hsl(ah, as, Math.min(0.92, al + 0.1)), grounds, 4.5, true) : readable(hsl(ah, as, al - 0.06), grounds, 4.5, false);
  const active = "#F5A524";
  return {
    bg, surface, surface2, surface3,
    border: dark ? "rgba(255, 255, 255, 0.05)" : "rgba(0, 0, 0, 0.06)",
    "border-med": dark ? "rgba(255, 255, 255, 0.13)" : "rgba(0, 0, 0, 0.12)",
    "border-strong": dark ? "rgba(255, 255, 255, 0.22)" : "rgba(0, 0, 0, 0.2)",
    text, "text-sub": textSub, "text-muted": textMuted,
    a1, a2, "btn-bg": a1, "btn-hover": btnHover, "on-accent": onAccent,
    "tag-bg": surface2, "tag-text": textSub,
    "record-bg": rgba(a1, dark ? 0.08 : 0.1), "record-text": a2,
    medal: a2, "medal-bg": rgba(a1, dark ? 0.08 : 0.1),
    "nav-bg": rgba(surface, 0.9),
    "active-border": active, "on-active": "#000000", "active-glow": rgba(active, 0.12), "active-bg": rgba(active, 0.08),
    error: dark ? "#F26464" : "#C62828",
    success: dark ? "#22C55E" : "#166534",
  };
}

/** Colour picker maths: hue 0–360, saturation and value 0–1 (the square of the palette and its hue strip). */
export function hsvToHex(h: number, s: number, v: number): string {
  const f = (n: number) => {
    const k = (n + ((((h % 360) + 360) % 360) / 60)) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return toHex([f(5) * 255, f(3) * 255, f(1) * 255]);
}

export function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const [r, g, b] = toRgb(hex).map((x) => x / 255);
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: max === 0 ? 0 : d / max, v: max };
}
