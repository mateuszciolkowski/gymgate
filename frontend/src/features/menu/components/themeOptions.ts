import type { Theme } from "@/hooks/useTheme";

/** Polish labels of the selectable themes. The colours live only in index.css. */
export interface ThemeOption {
  id: Theme;
  label: string;
  desc: string;
  isDark: boolean;
}

export const THEMES: ThemeOption[] = [
  { id: "dark", label: "Szmaragd", desc: "Ciemny, zielony", isDark: true },
  { id: "steel", label: "Kobalt", desc: "Granat i błękit", isDark: true },
  { id: "ember", label: "Żar", desc: "Węgiel i pomarańcz", isDark: true },
  { id: "violet", label: "Malina", desc: "Śliwka i róż", isDark: true },
  { id: "light", label: "Mięta", desc: "Jasny, zielony", isDark: false },
  { id: "sky", label: "Błękit", desc: "Jasny, niebieski", isDark: false },
  { id: "blossom", label: "Róż", desc: "Jasny, różany", isDark: false },
];

/** A card with two variants (ADR 032, 082): one base, two theme ids `<base>-dark` and `<base>-light`. */
export interface PairedThemeOption {
  base: string;
  label: string;
  desc: string;
  /** The variant a card picks before the user touches its switch. */
  first: "dark" | "light";
}

export const CRAZY_THEMES: PairedThemeOption[] = [
  { base: "grafit", label: "Grafit", desc: "Szary i limonka, wąskie litery", first: "dark" },
  { base: "bursztyn", label: "Bursztyn", desc: "Bursztynowe cyfry, techniczny krój", first: "dark" },
  { base: "granat", label: "Granat", desc: "Granat, róż i mięta, paski", first: "dark" },
  { base: "talerze", label: "Talerze", desc: "Kolory talerzy olimpijskich", first: "dark" },
];

/** Calm themes (ADR 082), shown right under "Własny"; same card and ids as the crazy ones. */
export const CALM_THEMES: PairedThemeOption[] = [
  { base: "kreda", label: "Kreda", desc: "Czarno-biała tablica", first: "dark" },
  { base: "las", label: "Las", desc: "Sosnowa zieleń i miód", first: "dark" },
  { base: "piernik", label: "Piernik", desc: "Ciepły brąz i cynamon", first: "dark" },
  { base: "fiord", label: "Fiord", desc: "Morski chłód", first: "dark" },
];

/** The picker's name of a theme, classic, calm or crazy. */
export const themeLabel = (id: Theme) =>
  (id === "custom" ? "Własny" : undefined) ??
  THEMES.find((t) => t.id === id)?.label ?? [...CALM_THEMES, ...CRAZY_THEMES].find((c) => id.startsWith(`${c.base}-`))?.label ?? "Szmaragd";
