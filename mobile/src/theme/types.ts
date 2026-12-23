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
  /** Inner shadow (only present when true). */
  inset?: boolean;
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
  /** Records only: text and its background. The accent stays for actions and the current choice (ADR 092). */
  medal: string;
  medalBg: string;
  navBg: string;
  activeBorder: string;
  /** Text on activeBorder. */
  onActive: string;
  activeGlow: string;
  activeBg: string;
  error: string;
  /** Added, done well. */
  success: string;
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
  /** Talerze: the three tiles are round plates (--gg-tile-aspect: 1) with an inner rim (--gg-tile-ring). */
  tileShape: { disc: boolean; ring: readonly BoxShadow[] };
  tiles: readonly [ThemeTile, ThemeTile, ThemeTile];
  /** Three stripe colours drawn along the top of the main cards, or null. */
  band: readonly [string, string, string] | null;
  /** Colour of the 1px background dot every 7px, or null. */
  textureDot: string | null;
  /** Icon style: a stroke width for every outline icon, or null to keep each icon's own width (classic). */
  icon: { stroke: number | null; cap: "round" | "square" | "butt"; join: "round" | "miter" };
  button: {
    /** One radius for every size, or null for the per-size theme radius (classic). */
    radius: number | null;
    transform: "none" | "uppercase";
    /** Letter spacing in em: multiply by the font size. */
    tracking: number;
    /** `display` uses the theme's display font at its own weight. */
    font: "body" | "display";
    shadow: readonly BoxShadow[];
    /** Border in the text colour when > 0. */
    borderWidth: number;
  };
  /** Bottom bar: floating pill or flat bar glued to the bottom, and how the active tab is marked. */
  nav: { style: "float" | "bar"; indicator: "color" | "fill" | "dot" | "underline" | "plates" };
  /** Segmented tabs: today's pill control, an accent underline, or outlined boxes. */
  tabs: "pill" | "underline" | "boxed";
  /** Drawing style of the nav and UI icons (shared/icons/iconSets.json); `default` keeps the app's own icons. */
  iconSet: "default" | "pixel" | "sketch" | "solid" | "duotone" | "geometric";
}
