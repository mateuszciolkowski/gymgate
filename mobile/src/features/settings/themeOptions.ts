import type { ThemeName } from "@/theme";

/** Polish labels of the selectable themes, as in the PWA themeOptions; the colours come from the generated themes. */
export interface ThemeOption {
  id: ThemeName;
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
