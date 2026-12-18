import { StyleSheet, Text, View } from "react-native";
import { formatTonnage, MUSCLE_WEEKS, VOLUME_WEEKS, weekStartLabel, type MuscleFrequency, type WeekVolume } from "@/domain/weeklyCharts";
import { cardShape, fonts, tabularNums, useTheme } from "@/theme";

/** Tonnage per week (12 weeks) and sets per primary muscle group (4 weeks), plain bars (#343, PWA WeeklyChartsCard). */
export function WeeklyChartsCard({ volume, muscles }: { volume: WeekVolume[]; muscles: MuscleFrequency[] }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const maxKg = Math.max(...volume.map((w) => w.kg));
  const maxSets = muscles[0]?.sets ?? 0;
  const current = volume[volume.length - 1]!;
  return (
    <View testID="weekly-charts" style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={styles.head}>
        <Text style={[styles.title, { color: c.text }]}>Objętość tygodniowa</Text>
        <Text style={[styles.muted, { color: c.textMuted }, tabularNums]}>Ten tydzień: {formatTonnage(current.kg)}</Text>
      </View>
      {maxKg === 0 ? (
        <Text style={[styles.empty, { color: c.textMuted }]}>Brak treningów w ostatnich {VOLUME_WEEKS} tygodniach.</Text>
      ) : (
        <>
          <View accessibilityRole="image" accessibilityLabel="Objętość w ostatnich 12 tygodniach" style={styles.bars}>
            {volume.map((w) => (
              <View key={w.start} testID="volume-bar" style={styles.barSlot}>
                <View style={{ height: `${Math.max((w.kg / maxKg) * 100, w.kg > 0 ? 3 : 0)}%`, backgroundColor: c.a2, opacity: w === current ? 1 : 0.6, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
              </View>
            ))}
          </View>
          <View style={styles.axis}>
            <Text style={[styles.muted, { color: c.textMuted }, tabularNums]}>{weekStartLabel(volume[0]!.start)}</Text>
            <Text style={[styles.muted, { color: c.textMuted }, tabularNums]}>{weekStartLabel(current.start)}</Text>
          </View>
        </>
      )}

      <Text style={[styles.title, styles.second, { color: c.text }]}>Partie w tygodniu</Text>
      {muscles.length === 0 ? (
        <Text style={[styles.empty, { color: c.textMuted }]}>Brak treningów w ostatnich {MUSCLE_WEEKS} tygodniach.</Text>
      ) : (
        <View style={styles.list}>
          {muscles.map((m) => (
            <View key={m.value} testID="muscle-row" style={styles.row}>
              <Text numberOfLines={1} style={[styles.rowLabel, { color: c.text }]}>{m.label}</Text>
              <View style={[styles.track, { backgroundColor: c.surface2 }]}>
                <View style={{ width: `${(m.sets / maxSets) * 100}%`, height: "100%", borderRadius: 4, backgroundColor: c.a2 }} />
              </View>
              <Text style={[styles.rowValue, { color: c.text }, tabularNums]}>{m.sets}</Text>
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
  head: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: 12 },
  title: { fontFamily: fonts.dmSans[700], fontSize: 13 },
  second: { marginTop: 20, marginBottom: 12 },
  muted: { fontFamily: fonts.dmSans[500], fontSize: 12 },
  empty: { fontFamily: fonts.dmSans[400], fontSize: 13, textAlign: "center", paddingVertical: 16 },
  bars: { flexDirection: "row", alignItems: "flex-end", gap: 4, height: 112 },
  barSlot: { flex: 1, height: "100%", justifyContent: "flex-end" },
  axis: { flexDirection: "row", justifyContent: "space-between", marginTop: 4 },
  list: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  rowLabel: { width: 112, fontFamily: fonts.dmSans[400], fontSize: 12 },
  track: { flex: 1, height: 8, borderRadius: 4 },
  rowValue: { width: 32, textAlign: "right", fontFamily: fonts.dmSans[700], fontSize: 12 },
  note: { marginTop: 8 },
});
