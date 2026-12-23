import { useCallback, useEffect, useState } from "react";
import { CUSTOM_THEME_STORAGE_KEY, customThemeColors, parseCustomTheme, type CustomThemeSettings } from "@/utils/customTheme";
import { FOLLOW_SYSTEM_STORAGE_KEY, themeInMode, type ThemeMode } from "@/utils/themeMode";

/** "Crazy themes" (ADR 032): each also sets font and shape, and comes as `<base>-dark` and `<base>-light`. */
export const CRAZY_THEMES = [
  "grafit-dark", "grafit-light",
  "bursztyn-dark", "bursztyn-light",
  "granat-dark", "granat-light",
  "talerze-dark", "talerze-light",
] as const;

/** Calm themes (ADR 082): colour, radii and icons only, no display font; also `<base>-dark` and `<base>-light`. */
export const CALM_THEMES = [
  "kreda-dark", "kreda-light",
  "las-dark", "las-light",
  "piernik-dark", "piernik-light",
  "fiord-dark", "fiord-light",
] as const;

export const VALID_THEMES = ["dark", "steel", "ember", "violet", "light", "sky", "blossom", "ember-light", "custom", ...CALM_THEMES, ...CRAZY_THEMES] as const;
export type Theme = (typeof VALID_THEMES)[number];

const DARK_THEMES = new Set<Theme>(["dark", "steel", "ember", "violet"]);

export const isCrazyTheme = (t: Theme) => (CRAZY_THEMES as readonly string[]).includes(t);
export const isDarkTheme = (t: Theme) =>
  t === "custom" ? loadCustomTheme().mode === "dark" : DARK_THEMES.has(t) || t.endsWith("-dark");

/** "Własny" theme (ADR 033): its settings live on the device next to the theme id. */
export const loadCustomTheme = () => parseCustomTheme(localStorage.getItem(CUSTOM_THEME_STORAGE_KEY));

/** The derived colours as `--gg-*` custom properties, for an inline style. */
export const customThemeVars = (s: CustomThemeSettings): Record<string, string> =>
  Object.fromEntries(Object.entries(customThemeColors(s)).map(([k, v]) => [`--gg-${k}`, v]));

/** Stores the settings and applies the custom theme at once (the theme id may already be `custom`). */
export function saveCustomTheme(s: CustomThemeSettings) {
  localStorage.setItem(CUSTOM_THEME_STORAGE_KEY, JSON.stringify(s));
  applyThemeClass("custom");
}

/** Icon sets of the calm and crazy themes (`--gg-icon-set`; drawings in `shared/icons/iconSets.json`, ThemedIcon). */
export type IconSet = "default" | "pixel" | "sketch" | "solid" | "duotone" | "geometric";

/** Classes for an element that carries a theme: the theme itself, plus `gg-crazy` that turns on its display font. */
export const themeClasses = (t: Theme) => (isCrazyTheme(t) ? `${t} gg-crazy` : t);

/** Themes removed from the picker: a device that stored one gets the closest kept theme. */
const REPLACED_THEMES: Record<string, Theme> = {
  graphite: "steel",
  crimson: "ember",
  sand: "light",
  sage: "light",
  slate: "sky",
  // Crazy themes retired in ADR 042: the dark ones become the default dark theme, the light ones the default light.
  "lupek-dark": "dark",
  "zeszyt-dark": "dark",
  "beton-dark": "dark",
  "kontrast-dark": "dark",
  "szwajcar-dark": "dark",
  "lupek-light": "light",
  "zeszyt-light": "light",
  "beton-light": "light",
  "kontrast-light": "light",
  "szwajcar-light": "light",
};

export function resolveTheme(stored: string | null): Theme {
  if (!stored) return "dark";
  return VALID_THEMES.find((t) => t === stored) ?? REPLACED_THEMES[stored] ?? "dark";
}

interface UseThemeReturn {
  /** The theme shown now: with `followSystem` the variant of the phone's mode. */
  theme: Theme;
  setTheme: (t: Theme) => void;
  isDark: boolean;
  /** "Jak telefon" (ADR 092): the dark or light variant follows the phone. */
  followSystem: boolean;
  setFollowSystem: (on: boolean) => void;
}

const DARK_QUERY = "(prefers-color-scheme: dark)";
/** The phone's mode; dark where the browser does not say. */
const systemMode = (): ThemeMode => (window.matchMedia?.(DARK_QUERY).matches === false ? "light" : "dark");

/** The variant of a theme in a mode; for "Własny" the mode is saved in its settings. */
export function switchMode(theme: Theme, mode: ThemeMode): Theme {
  if (theme === "custom" && loadCustomTheme().mode !== mode) saveCustomTheme({ ...loadCustomTheme(), mode });
  return themeInMode(theme, mode) as Theme;
}

/**
 * CSS cannot split a list, so the three colours of --gg-band go into --gg-band-1..3 (transparent without a band),
 * and `gg-banded` turns on the stripes over `.gg-band` cards (index.css).
 */
export function applyBand(el: HTMLElement) {
  const band = getComputedStyle(el).getPropertyValue("--gg-band").trim().split(/\s+/);
  const on = band.length === 3;
  el.classList.toggle("gg-banded", on);
  for (let i = 0; i < 3; i++) el.style.setProperty(`--gg-band-${i + 1}`, on ? band[i] : "transparent");
}

/** Keyword tokens (ADR 032) mirrored as `data-*` on the element, because CSS cannot branch on a custom property's value. */
const KEYWORD_ATTRS = {
  "--gg-icon-stroke": "iconStroke",
  "--gg-nav-style": "nav",
  "--gg-nav-indicator": "navInd",
  "--gg-tabs-style": "tabs",
  "--gg-btn-font": "btnFont",
  "--gg-icon-set": "iconSet",
} as const;

export function applyKeywordAttrs(el: HTMLElement) {
  const style = getComputedStyle(el);
  for (const [token, key] of Object.entries(KEYWORD_ATTRS)) {
    el.dataset[key] = style.getPropertyValue(token).trim();
  }
}

function applyThemeClass(theme: Theme) {
  const html = document.documentElement;
  html.classList.remove(...VALID_THEMES, "gg-crazy");
  // The custom theme takes shadows and shape from the classic theme of its mode, and its colours inline.
  const custom = theme === "custom" ? loadCustomTheme() : null;
  html.classList.add(...(custom ? [custom.mode] : themeClasses(theme).split(" ")));
  for (const [name, value] of Object.entries(customThemeVars(custom ?? parseCustomTheme(null)))) {
    if (custom) html.style.setProperty(name, value);
    else html.style.removeProperty(name);
  }
  applyBand(html);
  applyKeywordAttrs(html);
  // The phone's status bar takes the background of the theme.
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", getComputedStyle(html).getPropertyValue("--gg-bg").trim());
}

export function useTheme(): UseThemeReturn {
  const [followSystem, setFollow] = useState(() => localStorage.getItem(FOLLOW_SYSTEM_STORAGE_KEY) === "1");
  const [theme, setThemeState] = useState<Theme>(() => {
    const stored = resolveTheme(localStorage.getItem("theme"));
    const initial = followSystem ? switchMode(stored, systemMode()) : stored;
    applyThemeClass(initial);
    return initial;
  });

  useEffect(() => {
    localStorage.setItem("theme", theme);
    applyThemeClass(theme);
  }, [theme]);

  // The phone changes its mode while the app is open (sunset, the switch in its settings).
  useEffect(() => {
    if (!followSystem) return;
    const query = window.matchMedia?.(DARK_QUERY);
    const update = () => setThemeState((t) => switchMode(t, systemMode()));
    query?.addEventListener?.("change", update);
    return () => query?.removeEventListener?.("change", update);
  }, [followSystem]);

  const setFollowSystem = useCallback((on: boolean) => {
    localStorage.setItem(FOLLOW_SYSTEM_STORAGE_KEY, on ? "1" : "0");
    setFollow(on);
    if (on) setThemeState((t) => switchMode(t, systemMode()));
  }, []);

  return {
    theme,
    setTheme: setThemeState,
    isDark: isDarkTheme(theme),
    followSystem,
    setFollowSystem,
  };
}
