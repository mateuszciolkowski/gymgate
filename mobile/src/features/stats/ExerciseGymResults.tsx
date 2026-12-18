import { StyleSheet, Text, View } from "react-native";
import { fmtListDate } from "@/domain/formatters";
import { gymLabel, gymSetText, type GymSetupResult } from "@/domain/gymResults";
import { formatNumber } from "@/domain/numberFormat";
import { cardShape, fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";

const text = (set: { weight: number; reps: number }) => gymSetText(set, formatNumber);

/**
 * "Na siłowniach" (#351, PWA ExerciseGymResults): per gym, and per machine where the exercise was done on a named one
 * ("Wyciąg 1"), the last set and the best set. Shown even with one gym; ignores the gym filter.
 */
export function ExerciseGymResults({ results, gymNames, machineNames }: { results: GymSetupResult[]; gymNames: Record<string, string>; machineNames: Record<string, string> }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  if (results.length === 0) return null;
  return (
    <View testID="exercise-gym-results" style={styles.root}>
      <Text accessibilityRole="header" style={[styles.heading, { color: c.textSub }]}>Na siłowniach</Text>
      <View style={styles.list}>
        {results.map((r) => (
          <View key={r.setup} testID={`gym-result-${r.setup}`} style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[styles.title, display(700, true), { color: c.text }]}>
              {gymLabel(r.gym, gymNames)}
              {r.machineId && machineNames[r.machineId] ? ` · ${machineNames[r.machineId]}` : ""}
            </Text>
            <Text style={[styles.line, { color: c.textSub }, tabularNums]}>
              Ostatnio: <Text style={[styles.strong, { color: c.text }]}>{text(r.last)}</Text> · {fmtListDate(r.last.date)}
            </Text>
            <Text style={[styles.line, { color: c.textSub }, tabularNums]}>
              Najlepsza seria: <Text style={[styles.strong, { color: c.a2 }]}>{text(r.best)}</Text> · {fmtListDate(r.best.date)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginBottom: 16 },
  heading: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, marginBottom: 8 },
  list: { gap: 10 },
  card: { padding: 14, gap: 2 },
  title: { fontFamily: pwaBarlow[700], fontSize: 16, lineHeight: 21 },
  line: { fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 19 },
  strong: { fontFamily: fonts.dmSans[700] },
});
