import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { formatNumber } from "@/domain/numberFormat";
import { barKey, barOf, BARS, platesPerSide, platesText } from "@/domain/plates";
import { ChoiceModal } from "@/features/settings/ChoiceModal";
import { loadDeviceValue, saveDeviceValue } from "@/features/settings/progressionStore";
import { fonts, tabularNums, useTheme } from "@/theme";

/** What to put on the barbell for the offered weights, in kg (#588, ADR 153, PWA PlatesLine); a tap changes the bar of this exercise. */
export function PlatesLine({ exercise, weights }: { exercise: { id: string; name: string }; weights: number[] }) {
  const c = useTheme().theme.colors;
  const [bar, setBar] = useState(() => barOf(exercise.name, loadDeviceValue(barKey(exercise.id))));
  const [choosing, setChoosing] = useState(false);
  if (!weights.length) return null;
  const load = weights.length === 1 ? platesPerSide(weights[0]!, bar) : null;
  return (
    <>
      <Pressable accessibilityRole="button" testID="plates" onPress={() => setChoosing(true)} style={styles.root}>
        {load && load.plates.length > 0 ? (
          <View style={styles.picture}>
            <View style={[styles.bar, { width: 80, backgroundColor: c.textMuted }]} />
            {load.plates.map((p, i) => (
              <View key={i} style={[styles.plate, { height: 14 + p * 1.5, backgroundColor: c.a1 }]} />
            ))}
            <View style={[styles.bar, { width: 16, backgroundColor: c.textMuted }]} />
          </View>
        ) : null}
        {weights.map((w) => (
          <Text key={w} style={[styles.line, tabularNums, { color: c.text }]}>
            {weights.length > 1 ? <Text style={{ color: c.textSub }}>{formatNumber(w)} kg · </Text> : null}
            {platesText(w, bar)}
          </Text>
        ))}
        <Text style={[styles.note, tabularNums, { color: c.textMuted }]}>
          Gryf {formatNumber(bar)} kg, <Text style={styles.change}>zmień</Text>
        </Text>
      </Pressable>
      {choosing ? (
        <ChoiceModal
          title="Ile waży gryf?"
          subtitle={`W kilogramach, dla: ${exercise.name}`}
          options={BARS.map((b) => ({ value: b, label: formatNumber(b) }))}
          value={bar}
          testIDPrefix="bar"
          onClose={() => setChoosing(false)}
          onSave={(next) => {
            saveDeviceValue(barKey(exercise.id), String(next));
            setBar(next);
            setChoosing(false);
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  root: { minHeight: 44, marginTop: 4, paddingVertical: 6, alignItems: "center" },
  picture: { height: 44, marginBottom: 4, flexDirection: "row", alignItems: "center", gap: 3 },
  bar: { height: 5, borderRadius: 3 },
  plate: { width: 10, borderRadius: 3 },
  line: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 20, textAlign: "center" },
  note: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  change: { textDecorationLine: "underline" },
});
