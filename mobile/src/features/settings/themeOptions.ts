import type { GeneratedThemeName, ThemeName } from "@/theme";

/** One theme of the picker: its dark and light variant, each with its own id and name (ADR 092). */
export interface ThemeFamily {
  dark: { id: GeneratedThemeName; label: string };
  light: { id: GeneratedThemeName; label: string };
}

export const CLASSIC_THEMES: readonly ThemeFamily[] = [
  { dark: { id: "dark", label: "Szmaragd" }, light: { id: "light", label: "Mięta" } },
  { dark: { id: "steel", label: "Kobalt" }, light: { id: "sky", label: "Błękit" } },
  { dark: { id: "ember", label: "Żar" }, light: { id: "ember-light", label: "Żar" } },
  { dark: { id: "violet", label: "Malina" }, light: { id: "blossom", label: "Róż" } },
];

/** Calm themes (ADR 082). */
export const CALM_THEMES: readonly ThemeFamily[] = [
  { dark: { id: "kreda-dark", label: "Kreda" }, light: { id: "kreda-light", label: "Kreda" } },
  { dark: { id: "las-dark", label: "Las" }, light: { id: "las-light", label: "Las" } },
  { dark: { id: "piernik-dark", label: "Piernik" }, light: { id: "piernik-light", label: "Piernik" } },
  { dark: { id: "fiord-dark", label: "Fiord" }, light: { id: "fiord-light", label: "Fiord" } },
];

/** Crazy themes (ADR 032). */
export const CRAZY_THEMES: readonly ThemeFamily[] = [
  { dark: { id: "grafit-dark", label: "Grafit" }, light: { id: "grafit-light", label: "Grafit" } },
  { dark: { id: "bursztyn-dark", label: "Bursztyn" }, light: { id: "bursztyn-light", label: "Bursztyn" } },
  { dark: { id: "granat-dark", label: "Granat" }, light: { id: "granat-light", label: "Granat" } },
  { dark: { id: "talerze-dark", label: "Talerze" }, light: { id: "talerze-light", label: "Talerze" } },
];

/** The name of a theme in the menu. */
export const themeLabel = (id: ThemeName): string =>
  id === "custom"
    ? "Własny"
    : ([...CLASSIC_THEMES, ...CALM_THEMES, ...CRAZY_THEMES].flatMap((f) => [f.dark, f.light]).find((t) => t.id === id)?.label ?? "Szmaragd");
