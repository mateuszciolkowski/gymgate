import type { THEME_NAMES } from "./themes.generated";

/** A theme from the generated set (frontend/src/index.css). */
export type GeneratedThemeName = (typeof THEME_NAMES)[number];
/** `custom` is the "Własny" theme (ADR 033), built at run time from the user's palette. */
export type ThemeName = GeneratedThemeName | "custom";

export interface BoxShadow {
  offsetX: number;
  offsetY: number;
  blurRadius: number;
  spreadRadius: number;
  color: string;
}

export interface ThemeColors {
  bg: string;
  surface: string;
  surface2: string;
  surface3: string;
  border: string;
  borderMed: string;
  borderStrong: string;
  text: string;
  textSub: string;
  textMuted: string;
  a1: string;
  a2: string;
  btnBg: string;
  btnHover: string;
  /** Text and icons on an accent background (buttons, active chips). */
  onAccent: string;
  tagBg: string;
  tagText: string;
  recordBg: string;
  recordText: string;
  navBg: string;
  activeBorder: string;
  activeGlow: string;
  activeBg: string;
  error: string;
}

/** One of the three "Twoje ustawienia treningowe" tiles (--gg-tileN-bg/-fg/-label/-own). */
export interface ThemeTile {
  bg: string;
  fg: string;
  label: string;
  /** The "Własne" caption. */
  own: string;
}

export interface Theme {
  name: ThemeName;
  isDark: boolean;
  colors: ThemeColors;
  shadow: readonly BoxShadow[];
  shadowElevated: readonly BoxShadow[];
  /** Shadow of the main cards (ADR 032): none in the classic themes. */
  cardShadow: readonly BoxShadow[];
  /** Headings and numbers (ADR 032): CSS font name and weight; "Barlow" is the classic default. */
  display: { family: string; weight: number; transform: "none" | "uppercase" };
  radii: { sm: number; md: number; lg: number; tile: number };
  cardBorderWidth: number;
  tiles: readonly [ThemeTile, ThemeTile, ThemeTile];
  /** Three stripe colours drawn along the top of the main cards, or null. */
  band: readonly [string, string, string] | null;
  /** Colour of the 1px background dot every 7px, or null. */
  textureDot: string | null;
}
