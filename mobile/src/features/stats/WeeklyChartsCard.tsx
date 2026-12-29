import { StyleSheet, Text, View } from "react-native";
import { MUSCLE_WEEKS, type MuscleFrequency } from "@/domain/weeklyCharts";
import { Enter } from "@/ui/motion";
import { useLastTab } from "@/ui/navigation/NavContext";
import { cardShape, fonts, tabularNums, useTheme } from "@/theme";

/** Sets per primary muscle group over the last 4 weeks, plain bars (#343, PWA WeeklyChartsCard). */
export function WeeklyChartsCard({ muscles }: { muscles: MuscleFrequency[] }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const entered = useLastTab();
  const maxSets = muscles[0]?.sets ?? 0;
  return (
    <View testID="weekly-charts" style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}>
      <Text style={[styles.title, styles.head, { color: c.text }]}>Partie z 4 tygodni</Text>
      {muscles.length === 0 ? (
        <Text style={[styles.empty, { color: c.textMuted }]}>Brak treningów w ostatnich {MUSCLE_WEEKS} tygodniach.</Text>
      ) : (
        <View style={styles.list}>
          {muscles.map((m, i) => (
            <View key={m.value} testID="muscle-row" style={styles.row}>
              <Text numberOfLines={1} style={[styles.rowLabel, { color: c.text }]}>{m.label}</Text>
              <View style={[styles.track, { backgroundColor: c.surface2 }]}>
                <Enter from={{ scaleX: 0 }} ms={480} fade={0} delay={60 + i * 45} replay={entered} style={{ width: `${(m.sets / maxSets) * 100}%`, height: "100%", borderRadius: 4, backgroundColor: c.a2 }} />
              </View>
              <Enter from={{}} ms={200} fade={200} delay={220 + i * 45} replay={entered}>
                <Text style={[styles.rowValue, { color: c.text }, tabularNums]}>{m.sets}</Text>
              </Enter>
            </View>
          ))}
        </View>
      )}
      <Text style={[styles.muted, styles.note, { color: c.textMuted }]}>Serie z ostatnich {MUSCLE_WEEKS} tygodni, liczone dla głównych partii ćwiczenia.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderWidth: 1, marginBottom: 16 },
  head: { marginBottom: 12 },
  title: { fontFamily: fonts.dmSans[700], fontSize: 13 },
  muted: { fontFamily: fonts.dmSans[500], fontSize: 12 },
  empty: { fontFamily: fonts.dmSans[400], fontSize: 13, textAlign: "center", paddingVertical: 16 },
  list: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  rowLabel: { width: 128, fontFamily: fonts.dmSans[400], fontSize: 12 },
  track: { flex: 1, height: 8, borderRadius: 4 },
  rowValue: { width: 32, textAlign: "right", fontFamily: fonts.dmSans[700], fontSize: 12 },
  note: { marginTop: 8 },
});
