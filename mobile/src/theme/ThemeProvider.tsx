import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { TextStyle } from "react-native";
import { THEME_NAMES, themes } from "./themes.generated";
import { displayFontFamily, type DisplayWeight } from "./typography";
import type { Theme, ThemeName } from "./types";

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
  /**
   * Style of display text (headings, numbers) at a classic weight (`pwaBarlow`): the theme's display font, and for
   * `title` (screen and card titles) its text transform too.
   */
  display: (weight: DisplayWeight, title?: boolean) => TextStyle;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function isThemeName(value: unknown): value is ThemeName {
  return typeof value === "string" && (THEME_NAMES as readonly string[]).includes(value);
}

/** Themes removed from the picker: a device that stored one gets the closest kept theme (PWA resolveTheme). */
const REPLACED_THEMES: Record<string, ThemeName> = {
  graphite: "steel",
  crimson: "ember",
  sand: "light",
  sage: "light",
  slate: "sky",
};

export function resolveTheme(stored: string | null): ThemeName {
  if (isThemeName(stored)) return stored;
  return (stored && REPLACED_THEMES[stored]) || DEFAULT_THEME;
}

function readStored(storage: ThemeStorage): ThemeName {
  try {
    return resolveTheme(storage.getItemSync(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

export function ThemeProvider({
  storage,
  children,
}: {
  storage: ThemeStorage;
  children: ReactNode;
}) {
  const [themeName, setThemeName] = useState<ThemeName>(() => readStored(storage));

  const setTheme = useCallback(
    (name: ThemeName) => {
      setThemeName(name);
      try {
        storage.setItemSync(THEME_STORAGE_KEY, name);
      } catch {
        // persistence is best-effort; the choice still applies for this session
      }
    },
    [storage],
  );

  const value = useMemo<ThemeContextValue>(() => {
    const theme: Theme = themes[themeName];
    const display = (weight: DisplayWeight, title = false): TextStyle => ({
      fontFamily: displayFontFamily(theme.display, weight),
      ...(title && theme.display.transform !== "none" ? { textTransform: theme.display.transform } : null),
    });
    return { theme, themeName, isDark: theme.isDark, setTheme, display };
  }, [themeName, setTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}
