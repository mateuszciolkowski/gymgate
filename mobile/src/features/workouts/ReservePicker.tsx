import { Pressable, StyleSheet, Text, View } from "react-native";
import { RESERVE_CHOICES, reserveText } from "@/domain/timedSets";
import { fonts, MAX_FONT_SCALE, pwaBarlow, tabularNums, useTheme } from "@/theme";

/** 0, 1, 2, 3, 4+ repetitions left after a set (ADR 157); a second tap on the chosen one takes it back. */
export function ReservePicker({ value, onPick }: { value: number | null; onPick: (left: number | null) => void }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  return (
    <View style={styles.row}>
      {RESERVE_CHOICES.map((n) => {
        const on = value === n;
        return (
          <Pressable
            key={n}
            accessibilityRole="button"
            accessibilityLabel={`W zapasie ${reserveText(n)}`}
            accessibilityState={{ selected: on }}
            testID={`reserve-${n}`}
            onPress={() => onPick(on ? null : n)}
            style={[styles.choice, { backgroundColor: on ? c.a1 : c.surface, borderColor: on ? c.a1 : c.borderMed }]}
          >
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.number, display(800), tabularNums, { color: on ? c.onAccent : c.text }]}>{reserveText(n)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Asked under a set just saved; the next set can be logged without an answer. */
export function ReserveQuestion({ onAnswer }: { onAnswer: (left: number | null) => void }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View testID="reserve-question" style={[styles.box, { backgroundColor: c.surface2 }]}>
      <View style={styles.head}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.title, { color: c.text }]}>Ile powtórzeń jeszcze by weszło?</Text>
        <Pressable accessibilityRole="button" testID="reserve-skip" onPress={() => onAnswer(null)} style={styles.skip}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.skipText, { color: c.textSub }]}>Pomiń</Text>
        </Pressable>
      </View>
      <ReservePicker value={null} onPick={onAnswer} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  choice: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  number: { fontFamily: pwaBarlow[800], fontSize: 17 },
  box: { marginTop: 4, marginBottom: 12, borderRadius: 12, padding: 12 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 4 },
  title: { flex: 1, fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  skip: { minHeight: 44, paddingHorizontal: 8, justifyContent: "center" },
  skipText: { fontFamily: fonts.dmSans[600], fontSize: 13 },
});
