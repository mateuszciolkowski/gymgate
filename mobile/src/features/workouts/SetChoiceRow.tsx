import { Pressable, StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import type { ReadyValues } from "@/domain/readySet";
import { weightText, type WeightUnit } from "@/domain/weightUnit";
import { tourTarget } from "@/ui";
import { fonts, MAX_FONT_SCALE, tabularNums, useTheme } from "@/theme";

const values = (v: ReadyValues, unit: WeightUnit) => `${weightText(v.weight, unit)} × ${v.reps}`;

/** The choice before a new set (#333, ADR 047, PWA SetChoiceRow): equal buttons, nothing pre-selected; the first two save in one tap, "Wpisz sam" opens the editor. */
export function SetChoiceRow({
  setNumber,
  last,
  suggested,
  onPickLast,
  onPickSuggested,
  onOwn,
  ownTestID = "set-choice-own",
  unit = "kg",
}: {
  /** The set about to be added: "Seria 3". */
  setNumber: number;
  /** "Jak ostatnio", from the second set only the values of the previous one (ADR 097). */
  last: ReadyValues | null;
  suggested: ReadyValues | null;
  onPickLast: () => void;
  onPickSuggested: () => void;
  onOwn: () => void;
  /** The editor button keeps the `add-set-<n>` id the Maestro flows tap. */
  ownTestID?: string;
  /** How this machine is measured (ADR 085). */
  unit?: WeightUnit;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const button = (testID: string, label: string, sub: string | null, onPress: () => void) => (
    <Pressable
      key={testID}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={sub ? `${label}, ${sub}` : `Zapisz ${label}`}
      onPress={onPress}
      style={[styles.button, { backgroundColor: c.surface2, borderColor: c.borderMed }]}
    >
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.label, tabularNums, { color: c.text }]}>{label}</Text>
      {sub ? <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.sub, tabularNums, { color: c.textSub }]}>{sub}</Text> : null}
    </Pressable>
  );
  return (
    <View style={styles.root}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.title, { color: c.a2 }]}>Seria {setNumber}</Text>
      <View {...tourTarget("set")} testID="set-choices" style={styles.row}>
        {last ? (setNumber > 1 ? button("set-choice-last", values(last, unit), null, onPickLast) : button("set-choice-last", "Jak ostatnio", values(last, unit), onPickLast)) : null}
        {suggested ? button("set-choice-suggested", "Sugerowane", values(suggested, unit), onPickSuggested) : null}
        {button(ownTestID, "Wpisz sam", `${unit} × powt.`, onOwn)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8, paddingVertical: 8 },
  title: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
  row: { flexDirection: "row", gap: 8 },
  button: { flex: 1, minWidth: 0, minHeight: 60, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: 4, paddingVertical: 8 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 18, textAlign: "center" },
  sub: { fontFamily: fonts.dmSans[500], fontSize: 12, lineHeight: 18 },
});
