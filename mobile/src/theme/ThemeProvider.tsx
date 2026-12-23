import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useColorScheme, type TextStyle } from "react-native";
import {
  CUSTOM_THEME_STORAGE_KEY,
  customThemeColors,
  parseCustomTheme,
  type CustomThemeSettings,
} from "@/domain/customTheme";
import { FOLLOW_SYSTEM_STORAGE_KEY, themeInMode, type ThemeMode } from "@/domain/themeMode";
import { THEME_NAMES, themes } from "./themes.generated";
import { displayFontFamily, type DisplayWeight } from "./typography";
import type { Theme, ThemeColors, ThemeName } from "./types";

/** Same default and storage key as the PWA (`localStorage["theme"]`, default "dark"). */
export const DEFAULT_THEME: ThemeName = "dark";
export const THEME_STORAGE_KEY = "theme";

/** Synchronous device-level key/value store (expo-sqlite/kv-store in the app, a fake in tests). */
export interface ThemeStorage {
  getItemSync(key: string): string | null;
  setItemSync(key: string, value: string): void;
}

interface ThemeContextValue {
  theme: Theme;
  themeName: ThemeName;
  isDark: boolean;
  setTheme: (name: ThemeName) => void;
  /** Whether the theme takes the variant of the phone's mode ("Jak telefon", ADR 092). */
  followSystem: boolean;
  /** Picks the dark or light variant of the current theme, or follows the phone. */
  setMode: (mode: ThemeMode | "system") => void;
  /** Settings of the "Własny" theme (ADR 033), kept while another theme is active. */
  customTheme: CustomThemeSettings;
  /** Saves the "Własny" settings and switches to that theme. */
  setCustomTheme: (settings: CustomThemeSettings) => void;
  /**
   * Style of display text (headings, numbers) at a classic weight (`pwaBarlow`): the theme's display font, and for
   * `title` (screen and card titles) its text transform too.
   */
  display: (weight: DisplayWeight, title?: boolean) => TextStyle;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function isThemeName(value: unknown): value is ThemeName {
  return value === "custom" || (typeof value === "string" && (THEME_NAMES as readonly string[]).includes(value));
}

/**
 * The "Własny" theme (ADR 033): the classic theme of the same mode (shadows, shape) with every colour derived
 * from the settings; token `border-med` becomes `borderMed` and so on.
 */
export function customThemeFrom(settings: CustomThemeSettings): Theme {
  const base = themes[settings.mode];
  const colors = Object.fromEntries(
    Object.entries(customThemeColors(settings)).map(([token, value]) => [
      token.replace(/-(\w)/g, (_, ch: string) => ch.toUpperCase()),
      value,
    ]),
  ) as unknown as ThemeColors;
  return { ...base, name: "custom", isDark: settings.mode === "dark", colors };
}

/** Themes removed from the picker: a device that stored one gets the closest kept theme (PWA resolveTheme). */
const REPLACED_THEMES: Record<string, ThemeName> = {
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

export function resolveTheme(stored: string | null): ThemeName {
  if (isThemeName(stored)) return stored;
  return (stored && REPLACED_THEMES[stored]) || DEFAULT_THEME;
}

function readFollow(storage: ThemeStorage): boolean {
  try {
    return storage.getItemSync(FOLLOW_SYSTEM_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function readStored(storage: ThemeStorage): ThemeName {
  try {
    return resolveTheme(storage.getItemSync(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

function readCustom(storage: ThemeStorage): CustomThemeSettings {
  try {
    return parseCustomTheme(storage.getItemSync(CUSTOM_THEME_STORAGE_KEY));
  } catch {
    return parseCustomTheme(null);
  }
}

/** Persistence is best-effort; the choice still applies for this session. */
function save(storage: ThemeStorage, key: string, value: string) {
  try {
    storage.setItemSync(key, value);
  } catch {
    // ignored, see above
  }
}

export function ThemeProvider({
  storage,
  children,
}: {
  storage: ThemeStorage;
  children: ReactNode;
}) {
  // What the user picked; with `followSystem` the shown theme is its variant in the phone's mode.
  const [picked, setPicked] = useState<ThemeName>(() => readStored(storage));
  const [pickedCustom, setCustom] = useState<CustomThemeSettings>(() => readCustom(storage));
  const [followSystem, setFollow] = useState(() => readFollow(storage));
  const phone: ThemeMode = useColorScheme() === "light" ? "light" : "dark";

  const themeName = followSystem ? (themeInMode(picked, phone) as ThemeName) : picked;
  const customTheme = useMemo(
    () => (followSystem ? { ...pickedCustom, mode: phone } : pickedCustom),
    [followSystem, pickedCustom, phone],
  );

  const setTheme = useCallback(
    (name: ThemeName) => {
      setPicked(name);
      save(storage, THEME_STORAGE_KEY, name);
    },
    [storage],
  );

  const setCustomTheme = useCallback(
    (settings: CustomThemeSettings) => {
      setCustom(settings);
      save(storage, CUSTOM_THEME_STORAGE_KEY, JSON.stringify(settings));
      setTheme("custom");
    },
    [storage, setTheme],
  );

  const setMode = useCallback(
    (mode: ThemeMode | "system") => {
      setFollow(mode === "system");
      save(storage, FOLLOW_SYSTEM_STORAGE_KEY, mode === "system" ? "1" : "0");
      if (mode === "system") return;
      if (themeName === "custom") setCustomTheme({ ...customTheme, mode });
      else setTheme(themeInMode(themeName, mode) as ThemeName);
    },
    [storage, themeName, customTheme, setTheme, setCustomTheme],
  );

  const value = useMemo<ThemeContextValue>(() => {
    const theme: Theme = themeName === "custom" ? customThemeFrom(customTheme) : themes[themeName];
    const display = (weight: DisplayWeight, title = false): TextStyle => ({
      fontFamily: displayFontFamily(theme.display, weight),
      ...(title && theme.display.transform !== "none" ? { textTransform: theme.display.transform } : null),
    });
    return { theme, themeName, isDark: theme.isDark, setTheme, followSystem, setMode, customTheme, setCustomTheme, display };
  }, [themeName, setTheme, followSystem, setMode, customTheme, setCustomTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** The theme outside a provider is null: for leaf components (icons) that also render bare in tests. */
export function useOptionalTheme(): Theme | null {
  return useContext(ThemeContext)?.theme ?? null;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}
