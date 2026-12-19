import { Pressable, StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { formatNumber } from "@/domain/numberFormat";
import type { ReadyValues } from "@/domain/readySet";
import { fonts, MAX_FONT_SCALE, tabularNums, useTheme } from "@/theme";

const values = (v: ReadyValues) => `${formatNumber(v.weight)} × ${v.reps}`;

/** The choice before a new set (#333, ADR 047, PWA SetChoiceRow): equal buttons, nothing pre-selected; the first two save in one tap, "Wpisz sam" opens the editor. */
export function SetChoiceRow({
  last,
  suggested,
  onPickLast,
  onPickSuggested,
  onOwn,
  ownTestID = "set-choice-own",
}: {
  last: ReadyValues | null;
  suggested: ReadyValues | null;
  onPickLast: () => void;
  onPickSuggested: () => void;
  onOwn: () => void;
  /** The editor button keeps the `add-set-<n>` id the Maestro flows tap. */
  ownTestID?: string;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const button = (testID: string, label: string, sub: string | null, onPress: () => void) => (
    <Pressable
      key={testID}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={sub ? `${label}, ${sub}` : label}
      onPress={onPress}
      style={[styles.button, { backgroundColor: c.surface2, borderColor: c.borderMed }]}
    >
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.label, { color: c.text }]}>{label}</Text>
      {sub ? <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.sub, tabularNums, { color: c.textMuted }]}>{sub}</Text> : null}
    </Pressable>
  );
  return (
    <View testID="set-choices" style={styles.row}>
      {last ? button("set-choice-last", "Jak ostatnio", values(last), onPickLast) : null}
      {suggested ? button("set-choice-suggested", "Sugerowane", values(suggested), onPickSuggested) : null}
      {button(ownTestID, "Wpisz sam", null, onOwn)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  button: { flex: 1, minWidth: 0, minHeight: 56, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: 8, paddingVertical: 8 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
  sub: { fontFamily: fonts.dmSans[500], fontSize: 12, lineHeight: 18 },
});
