import type { ViewStyle } from "react-native";
import { toBoxShadow } from "./boxShadow";
import type { Theme } from "./types";

/** Shape of a main card (ADR 032): the theme's large radius, card border width and shadow. Colours stay per card. */
export function cardShape(theme: Theme): ViewStyle {
  return { borderRadius: theme.radii.lg, borderWidth: theme.cardBorderWidth, boxShadow: toBoxShadow(theme.cardShadow) };
}
