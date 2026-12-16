import type { GeneratedThemeName, ThemeName } from "@/theme";

/** Polish labels of the selectable themes, as in the PWA themeOptions; the colours come from the generated themes. */
export interface ThemeOption {
  id: GeneratedThemeName;
  label: string;
  desc: string;
  isDark: boolean;
}

export const THEME_OPTIONS: readonly ThemeOption[] = [
  { id: "dark", label: "Szmaragd", desc: "Ciemny, zielony", isDark: true },
  { id: "steel", label: "Kobalt", desc: "Granat i błękit", isDark: true },
  { id: "ember", label: "Żar", desc: "Węgiel i pomarańcz", isDark: true },
  { id: "violet", label: "Malina", desc: "Śliwka i róż", isDark: true },
  { id: "light", label: "Mięta", desc: "Jasny, zielony", isDark: false },
  { id: "sky", label: "Błękit", desc: "Jasny, niebieski", isDark: false },
  { id: "blossom", label: "Róż", desc: "Jasny, różany", isDark: false },
];

/** A "Crazy themes" card (ADR 032): one base, two theme ids `<base>-dark` and `<base>-light`. Same as the PWA. */
export interface CrazyThemeOption {
  base: string;
  label: string;
  desc: string;
  /** The variant a card picks before the user touches its switch. */
  first: "dark" | "light";
}

export const CRAZY_THEMES: readonly CrazyThemeOption[] = [
  { base: "grafit", label: "Grafit", desc: "Szary i limonka, wąskie litery", first: "dark" },
  { base: "bursztyn", label: "Bursztyn", desc: "Bursztynowe cyfry, techniczny krój", first: "dark" },
  { base: "lupek", label: "Łupek", desc: "Zielonkawy łupek i kreda", first: "dark" },
  { base: "zeszyt", label: "Zeszyt", desc: "Papier, atrament, maszynowe cyfry", first: "light" },
  { base: "beton", label: "Beton", desc: "Beton i żółty akcent", first: "light" },
  { base: "kontrast", label: "Kontrast", desc: "Ramki i twardy cień", first: "light" },
  { base: "granat", label: "Granat", desc: "Granat, róż i mięta, paski", first: "dark" },
  { base: "szwajcar", label: "Szwajcar", desc: "Siatka, kreski, wielkie liczby", first: "light" },
  { base: "talerze", label: "Talerze", desc: "Kolory talerzy olimpijskich", first: "dark" },
];

/** The picker's name of a theme: classic, "Własny" (ADR 033) or crazy. */
export const themeLabel = (id: ThemeName): string =>
  (id === "custom" ? "Własny" : null) ??
  THEME_OPTIONS.find((t) => t.id === id)?.label ??
  CRAZY_THEMES.find((c) => id.startsWith(`${c.base}-`))?.label ??
  "Szmaragd";
