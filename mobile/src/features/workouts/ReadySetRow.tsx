import { Pressable, StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { formatNumber } from "@/domain/numberFormat";
import { fonts, MAX_FONT_SCALE, pwaBarlow, tabularNums, useTheme } from "@/theme";

/** "Gotowa seria" (#333, PWA ReadySetRow): the next set as a dashed row; the tick saves it, the numbers open the editor. */
export function ReadySetRow({
  setNumber,
  weight,
  reps,
  onEdit,
  onSave,
}: {
  setNumber: number;
  weight: string;
  reps: string;
  onEdit: () => void;
  onSave: () => void;
}) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  return (
    <View testID="ready-set" style={[styles.row, { borderColor: c.a1 }]}>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.number, { color: c.textMuted }]}>#{setNumber}</Text>
      <Pressable testID="ready-set-edit" accessibilityRole="button" accessibilityLabel={`Edytuj serię ${setNumber}`} onPress={onEdit} style={styles.values}>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.big, display(800), tabularNums, { color: c.text }]}>{formatNumber(weight)}</Text>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.unit, { color: c.textMuted }]}>kg</Text>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.times, { color: c.text }]}>×</Text>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.big, display(800), tabularNums, { color: c.text }]}>{reps}</Text>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.unit, { color: c.textMuted }]}>powt.</Text>
      </Pressable>
      <Pressable testID="ready-set-save" accessibilityRole="button" accessibilityLabel="Zapisz serię" onPress={onSave} style={[styles.tick, { backgroundColor: c.a1 }]}>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.tickText, { color: c.onAccent }]}>✓</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, borderWidth: 1.5, borderStyle: "dashed", backgroundColor: "transparent", paddingHorizontal: 12, paddingVertical: 6 },
  number: { width: 24, textAlign: "center", fontFamily: fonts.dmSans[700], fontVariant: ["tabular-nums"], fontSize: 12 },
  values: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: "row", alignItems: "baseline", justifyContent: "center", gap: 6, paddingVertical: 10 },
  big: { fontFamily: pwaBarlow[800], fontSize: 18 },
  unit: { fontFamily: fonts.dmSans[500], fontSize: 12 },
  times: { fontFamily: fonts.dmSans[700], fontSize: 14, opacity: 0.4, paddingHorizontal: 2 },
  tick: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  tickText: { fontFamily: fonts.dmSans[700], fontSize: 22, lineHeight: 26 },
});
