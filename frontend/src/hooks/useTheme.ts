import { useState, useEffect } from "react";

export const VALID_THEMES = ["dark", "steel", "ember", "violet", "light", "sky", "blossom"] as const;
export type Theme = (typeof VALID_THEMES)[number];

const DARK_THEMES = new Set<Theme>(["dark", "steel", "ember", "violet"]);

/** Themes removed from the picker: a device that stored one gets the closest kept theme. */
const REPLACED_THEMES: Record<string, Theme> = {
  graphite: "steel",
  crimson: "ember",
  sand: "light",
  sage: "light",
  slate: "sky",
};

export function resolveTheme(stored: string | null): Theme {
  if (!stored) return "dark";
  return VALID_THEMES.find((t) => t === stored) ?? REPLACED_THEMES[stored] ?? "dark";
}

interface UseThemeReturn {
  theme: Theme;
  setTheme: (t: Theme) => void;
  isDark: boolean;
}

function applyThemeClass(theme: Theme) {
  const html = document.documentElement;
  html.classList.remove(...VALID_THEMES);
  html.classList.add(theme);
  // The phone's status bar takes the background of the theme.
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", getComputedStyle(html).getPropertyValue("--gg-bg").trim());
}

export function useTheme(): UseThemeReturn {
  const [theme, setThemeState] = useState<Theme>(() => {
    const initial = resolveTheme(localStorage.getItem("theme"));
    applyThemeClass(initial);
    return initial;
  });

  useEffect(() => {
    localStorage.setItem("theme", theme);
    applyThemeClass(theme);
  }, [theme]);

  return {
    theme,
    setTheme: setThemeState,
    isDark: DARK_THEMES.has(theme),
  };
}
