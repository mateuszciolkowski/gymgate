import { Pressable, StyleSheet, Text, View } from "react-native";
import { RESERVE_CHOICES, reserveText } from "@/domain/timedSets";
import { fonts, MAX_FONT_SCALE, pwaBarlow, tabularNums, useTheme } from "@/theme";

/** Opens under a set when its "zapas 2" is tapped: 0, 1, 2, 3, 4+ repetitions left (ADR 158). */
export function ReservePicker({ value, onPick }: { value: number | null; onPick: (left: number) => void }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  return (
    <View testID="reserve-box" style={[styles.box, { backgroundColor: c.surface2 }]}>
    <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.title, { color: c.text }]}>Ile powtórzeń jeszcze by weszło?</Text>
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
            onPress={() => onPick(n)}
            style={[styles.choice, { backgroundColor: on ? c.a1 : c.surface, borderColor: on ? c.a1 : c.borderMed }]}
          >
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.number, display(800), tabularNums, { color: on ? c.onAccent : c.text }]}>{reserveText(n)}</Text>
          </Pressable>
        );
      })}
    </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  choice: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  number: { fontFamily: pwaBarlow[800], fontSize: 17 },
  box: { marginTop: 4, marginBottom: 12, borderRadius: 12, padding: 12 },
  title: { marginBottom: 8, fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
});
