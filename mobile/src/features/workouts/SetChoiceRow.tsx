import { Pressable, StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { formatNumber } from "@/domain/numberFormat";
import { platesText } from "@/domain/plates";
import type { ProgressTip } from "@/domain/progressTip";
import type { ReadyValues } from "@/domain/readySet";
import { fromKg, type WeightUnit } from "@/domain/weightUnit";
import { Icon, tourTarget } from "@/ui";
import { Plates } from "./PlatesLine";
import { fonts, MAX_FONT_SCALE, pwaBarlow, tabularNums, useTheme } from "@/theme";

/** The choice before a new set (ADR 101, PWA SetChoiceRow): "Powtórz" and the assistant's button save in one tap and look the same; typing another result is the quiet button below. */
export function SetChoiceRow({
  setNumber,
  limit,
  last,
  lastLabel = "Powtórz",
  tip,
  onPick,
  onOwn,
  ownTestID = "set-choice-own",
  unit = "kg",
  bar,
}: {
  /** The set about to be added and how many are planned: "Seria 2 z 3". */
  setNumber: number;
  limit: number;
  /** "Powtórz": the previous set, before the first one the last workout; null when nothing is known. */
  last: ReadyValues | null;
  /** "Zacznij od" on a machine new to the user (ADR 166). */
  lastLabel?: string;
  /** The line under the heading and the second button (ADR 101). */
  tip: ProgressTip;
  onPick: (values: ReadyValues) => void;
  onOwn: () => void;
  /** The editor button keeps the `add-set-<n>` id the Maestro flows tap. */
  ownTestID?: string;
  /** How this machine is measured (ADR 085). */
  unit?: WeightUnit;
  /** The bar in kg: the buttons draw the plates for it (ADR 171); absent without a barbell or with the option off. */
  bar?: number;
}) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const { line, second } = tip;
  const small = [styles.unit, { color: c.textSub }];
  const option = (testID: string, label: string, more: string | null, { weight, reps }: ReadyValues) => {
    const loaded = Number(weight) > 0;
    const shown = formatNumber(fromKg(Number(weight), unit));
    return (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${label}${more ? ` ${more}` : ""}, ${loaded ? `${shown} ${unit} × ${reps}` : `${reps} powt.`}${bar !== undefined && loaded ? `. ${platesText(Number(weight), bar)}` : ""}`}
        onPress={() => onPick({ weight, reps })}
        style={({ pressed }) => [styles.option, { backgroundColor: c.surface2, borderColor: c.borderMed }, pressed && styles.pressed]}
      >
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} numberOfLines={1} adjustsFontSizeToFit style={[styles.label, tabularNums, { color: c.textSub }]}>
          {label}
          {more ? <Text style={[styles.more, { color: c.a2 }]}> {more}</Text> : null}
        </Text>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} numberOfLines={1} adjustsFontSizeToFit style={[styles.big, display(800), tabularNums, { color: c.text }]}>
          {loaded ? (
            <>
              {shown} <Text style={small}>{unit} ×</Text> {reps}
            </>
          ) : (
            <>
              {reps} <Text style={small}>powt.</Text>
            </>
          )}
        </Text>
        {bar !== undefined && loaded ? <Plates weight={Number(weight)} bar={bar} /> : null}
      </Pressable>
    );
  };
  const known = last || second;
  return (
    <View style={[styles.root, { borderColor: c.border }]}>
      <View style={styles.head}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.title, tabularNums, { color: c.text }]}>{`Seria ${setNumber} z ${limit}`}</Text>
        {known && setNumber === 1 ? <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.hint, { color: c.textSub }]}>Dotknij, żeby zapisać</Text> : null}
      </View>
      {line ? (
        <Text testID="progress-tip" accessibilityLiveRegion="polite" maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.line, tabularNums, { color: c.textSub }]}>{line}</Text>
      ) : null}
      <View {...tourTarget("set")} testID="set-choices" style={styles.choices}>
        {known ? (
          <View style={styles.row}>
            {last ? option("set-choice-last", lastLabel, null, last) : null}
            {second ? option("set-choice-suggested", second.label, second.more, second.values) : null}
          </View>
        ) : null}
        <Pressable
          testID={ownTestID}
          accessibilityRole="button"
          onPress={onOwn}
          style={({ pressed }) => [styles.own, known ? null : [styles.ownOnly, { backgroundColor: c.surface2, borderColor: c.borderMed }], pressed && styles.pressed]}
        >
          <Icon name="pencil" size={16} color={known ? c.textSub : c.text} />
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[known ? styles.ownText : styles.ownOnlyText, { color: known ? c.textSub : c.text }]}>{known ? "Wpisz inny wynik" : "Wpisz wynik"}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { borderTopWidth: 1, paddingTop: 14 },
  head: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", columnGap: 8 },
  title: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 20 },
  hint: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  line: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18, marginTop: 2 },
  choices: { gap: 8, marginTop: 10 },
  row: { flexDirection: "row", gap: 8 },
  option: { flex: 1, minWidth: 0, minHeight: 76, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: 6, paddingVertical: 10 },
  pressed: { transform: [{ scale: 0.98 }] },
  label: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 16 },
  more: { fontFamily: fonts.dmSans[700] },
  big: { fontFamily: pwaBarlow[800], fontSize: 17, lineHeight: 24 },
  unit: { fontFamily: fonts.dmSans[500], fontSize: 13 },
  own: { minHeight: 48, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  ownOnly: { minHeight: 56, borderWidth: 1 },
  ownText: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  ownOnlyText: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 20 },
});
