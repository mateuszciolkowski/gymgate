import { createContext, useContext } from "react";
import { StyleSheet } from "react-native";
import { useTheme } from "@/theme";

/** True inside a card of joined rows (ADR 139): a row or a switch there has no look of its own, only a line above it. */
export const RowGroup = createContext(false);

/** The style that takes a row's own look away; null for a lone row. The first line hides under the card's edge. */
export function useGroupedRow() {
  const { theme } = useTheme();
  return useContext(RowGroup)
    ? { backgroundColor: "transparent", borderRadius: 0, borderWidth: 0, borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border, boxShadow: [], paddingVertical: 12 }
    : null;
}
