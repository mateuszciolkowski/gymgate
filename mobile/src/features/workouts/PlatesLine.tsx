import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { formatNumber } from "@/domain/numberFormat";
import { BARS, platesPerSide, plateStack } from "@/domain/plates";
import { ChoiceModal } from "@/features/settings/ChoiceModal";
import { fonts, MAX_FONT_SCALE, tabularNums, useTheme } from "@/theme";
import { ScaledText as Text } from "@/ui/ScaledText";

/** Heavier is taller, and the smallest still holds its number. */
const plateHeight = (label: string) => 20 + Number(label.split(" ").at(-1)!.replace(",", "."));

/** One end of the barbell with the plates to put on it, inside the button of that weight (ADR 171, PWA Plates). The button's label says them. */
export function Plates({ weight, bar }: { weight: number; bar: number }) {
  const c = useTheme().theme.colors;
  const load = platesPerSide(weight, bar);
  const drawn = !!load?.plates.length;
  return (
    <View testID="plates-drawing" style={styles.drawing}>
      {drawn ? (
        <View style={styles.picture}>
          <View style={[styles.bar, { width: 12, backgroundColor: c.textMuted }]} />
          {plateStack(load.plates).map((label, i) => (
            <View key={i} style={[styles.plate, { height: plateHeight(label), backgroundColor: c.surface3, borderColor: c.a1 }]}>
              <Text allowFontScaling={false} style={[styles.number, tabularNums, { color: c.text }]}>{label.replaceAll(" ", "")}</Text>
            </View>
          ))}
          <View style={[styles.bar, { width: 8, backgroundColor: c.textMuted }]} />
        </View>
      ) : null}
      {!drawn || load.left > 0 ? (
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.missing, tabularNums, { color: c.textSub }]}>
          {!load ? "Gryf waży więcej" : load.left > 0 ? `${drawn ? "" : "Sam gryf, "}brakuje ${formatNumber(load.left * 2)} kg` : "Sam gryf"}
        </Text>
      ) : null}
    </View>
  );
}

/** Under the buttons: what the drawings mean and the bar they count with; a tap changes the bar of this exercise (ADR 153, PWA PlatesLine). */
export function PlatesLine({ exerciseName, bar, onBar }: { exerciseName: string; bar: number; onBar: (bar: number) => void }) {
  const c = useTheme().theme.colors;
  const [choosing, setChoosing] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" testID="plates" onPress={() => setChoosing(true)} style={styles.root}>
        <Text style={[styles.note, tabularNums, { color: c.textSub }]}>
          Talerze na jedną stronę. Gryf {formatNumber(bar)} kg, <Text style={styles.change}>zmień</Text>
        </Text>
      </Pressable>
      {choosing ? (
        <ChoiceModal
          title="Ile waży gryf?"
          subtitle={`W kilogramach, dla: ${exerciseName}`}
          options={BARS.map((b) => ({ value: b, label: formatNumber(b) }))}
          value={bar}
          testIDPrefix="bar"
          onClose={() => setChoosing(false)}
          onSave={(next) => {
            onBar(next);
            setChoosing(false);
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  root: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  drawing: { marginTop: 6, alignItems: "center", gap: 2 },
  picture: { height: 40, flexDirection: "row", alignItems: "center" },
  bar: { height: 5, borderRadius: 3 },
  plate: { minWidth: 22, marginRight: 2, paddingHorizontal: 4, borderRadius: 5, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  number: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 15 },
  missing: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 16 },
  note: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18, textAlign: "center" },
  change: { textDecorationLine: "underline" },
});
