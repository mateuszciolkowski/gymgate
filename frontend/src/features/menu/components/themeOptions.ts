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
