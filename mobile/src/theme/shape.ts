import type { ViewStyle } from "react-native";
import { toBoxShadow } from "./boxShadow";
import type { Theme } from "./types";

/** Shape of a main card (ADR 032): the theme's large radius, card border width and shadow. Colours stay per card. */
export function cardShape(theme: Theme): ViewStyle {
  return { borderRadius: theme.radii.lg, borderWidth: theme.cardBorderWidth, boxShadow: toBoxShadow(theme.cardShadow) };
}

/** A row of a list drawn as one card: side borders on every row, a divider between them, corners on the first and last. */
export function groupedRow(theme: Theme, first: boolean, last: boolean): ViewStyle {
  const [r, w] = [theme.radii.lg, theme.cardBorderWidth];
  return {
    borderLeftWidth: w,
    borderRightWidth: w,
    borderTopWidth: first ? w : 1,
    borderBottomWidth: last ? w : 0,
    borderTopLeftRadius: first ? r : 0,
    borderTopRightRadius: first ? r : 0,
    borderBottomLeftRadius: last ? r : 0,
    borderBottomRightRadius: last ? r : 0,
  };
}
