import { Children, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Icon } from "./icons";

/** Actions of a window as one quiet card, instead of a stack of large buttons (PWA ActionList). */
export function ActionList({ children }: { children: ReactNode }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View style={[styles.list, { backgroundColor: c.surface2, borderColor: c.border, borderRadius: theme.radii.md }]}>
      {Children.toArray(children).map((row, i) => (
        <View key={i} style={i > 0 && { borderTopWidth: 1, borderTopColor: c.border }}>{row}</View>
      ))}
    </View>
  );
}

/** One action: what a tap does, a line under it when needed, what is set now on the right. */
export function ActionRow({ label, desc, value, danger, disabled, testID, onPress }: {
  label: string;
  desc?: ReactNode;
  value?: string;
  danger?: boolean;
  disabled?: boolean;
  testID?: string;
  onPress: () => void;
}) {
  const c = useTheme().theme.colors;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} testID={testID} disabled={disabled} onPress={onPress} style={[styles.row, disabled && styles.disabled]}>
      <View style={styles.fill}>
        <Text style={[styles.label, { color: danger ? c.error : c.text }]}>{label}</Text>
        {typeof desc === "string" ? <Text style={[styles.desc, { color: c.textMuted }]}>{desc}</Text> : desc}
      </View>
      {value ? <Text numberOfLines={1} style={[styles.value, tabularNums, { color: c.textSub }]}>{value}</Text> : null}
      {danger ? null : <Icon name="chevronRight" size={14} strokeWidth={2.5} color={c.textMuted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { borderWidth: 1, overflow: "hidden" },
  row: { minHeight: 54, paddingLeft: 16, paddingRight: 12, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 10 },
  disabled: { opacity: 0.5 },
  fill: { flex: 1, minWidth: 0 },
  label: { fontFamily: fonts.dmSans[600], fontSize: 15, lineHeight: 21 },
  desc: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 2 },
  value: { maxWidth: "45%", fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
});
