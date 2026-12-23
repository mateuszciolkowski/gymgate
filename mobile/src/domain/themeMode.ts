/**
 * Every theme has a dark and a light variant (ADR 092): the picker's "Ciemny | Jasny" and "Jak telefon" switch between
 * them. Same file in frontend/src/utils/themeMode.ts; fixture `shared/parity/themeMode.json`.
 */
export type ThemeMode = "dark" | "light";

/** Device storage: "1" while the theme follows the phone's dark and light mode. */
export const FOLLOW_SYSTEM_STORAGE_KEY = "themeFollowsSystem";

/** The classic pairs, dark id then light id; every other theme is `<base>-dark` and `<base>-light`. */
export const CLASSIC_PAIRS = [
  ["dark", "light"],
  ["steel", "sky"],
  ["ember", "ember-light"],
  ["violet", "blossom"],
] as const;

/** The variant of a theme in a mode. "Własny" keeps its id: its mode is one of its settings. */
export function themeInMode(id: string, mode: ThemeMode): string {
  const pair = CLASSIC_PAIRS.find((p) => (p as readonly string[]).includes(id));
  return pair ? pair[mode === "dark" ? 0 : 1] : id.replace(/-(dark|light)$/, `-${mode}`);
}
