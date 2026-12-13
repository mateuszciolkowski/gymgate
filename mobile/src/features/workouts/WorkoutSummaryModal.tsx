import { ScrollView, StyleSheet, Text, View } from "react-native";
import { fmtDuration, setsWord } from "@/domain/formatters";
import { summaryCheer, type WorkoutSummary } from "@/domain/workoutSummary";
import { fonts, pwaBarlow, typeScale, useTheme } from "@/theme";
import { Button, Modal, MuscleMap } from "@/ui";
import { formatNumber } from "@/domain/numberFormat";

interface Props {
  summary: WorkoutSummary | null;
  /** "Gotowe", the close button, Android back and a backdrop tap all end here. */
  onClose: () => void;
}

const kg = (n: number) => `${formatNumber(n)} kg`;

/** Shown right after a workout is finished (#154, PWA WorkoutSummaryModal): praise (#225), time, reps and the exercises. Data comes from the local DB. */
export function WorkoutSummaryModal({ summary, onClose }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  if (!summary) return null;
  const { totals } = summary;
  const cheer = summaryCheer(totals);
  const stats: Array<[string, string, string]> = [
    ["summary-duration", "Czas", fmtDuration(summary.durationSeconds)],
    ["summary-reps", "Powtórzenia", String(totals.reps)],
  ];
  const heading = [styles.heading, { color: c.textMuted }];

  return (
    <Modal isOpen onClose={onClose} title="Trening zakończony" subtitle="Podsumowanie">
      <ScrollView testID="workout-summary" style={styles.scroll} contentContainerStyle={styles.content}>
        {cheer ? (
          <Text testID="summary-cheer" style={[styles.cheer, { color: c.a1 }]}>
            {cheer}
          </Text>
        ) : null}
        <View style={styles.grid}>
          {stats.map(([id, label, value]) => (
            <View key={id} testID={id} style={[styles.stat, { backgroundColor: c.surface2 }]}>
              <Text style={heading}>{label}</Text>
              <Text style={[styles.statValue, { color: c.text }]}>{value}</Text>
            </View>
          ))}
        </View>

        {summary.muscles.groups.length > 0 ? (
          <>
            <Text style={heading}>Partie mięśni</Text>
            <View style={[styles.row, { backgroundColor: c.surface2 }]}>
              <MuscleMap load={summary.muscles} />
            </View>
          </>
        ) : null}

        <Text style={heading}>Ćwiczenia ({totals.exercises})</Text>
        <View style={styles.list}>
          {summary.exercises.map((e) => {
            const cmp = summary.comparisons?.[e.exerciseId];
            return (
            <View key={e.exerciseId} style={[styles.row, { backgroundColor: c.surface2 }]}>
              <View style={styles.nameRow}>
                <Text style={[styles.name, { color: c.text }]}>{e.name}</Text>
                {cmp?.record ? (
                  <Text testID={`summary-record-${e.exerciseId}`} style={[styles.badge, { color: c.a1, backgroundColor: c.surface3 }]}>
                    Rekord
                  </Text>
                ) : null}
              </View>
              <Text style={[styles.meta, { color: c.textSub }]}>
                {`${e.sets} ${setsWord(e.sets)} · ${kg(e.volume)}`}
                {e.bestWeight !== null ? ` · najlepsza ${kg(e.bestWeight)} × ${e.bestReps}` : ""}
              </Text>
              {cmp?.change != null ? (
                <Text testID={`summary-change-${e.exerciseId}`} style={[styles.meta, { color: cmp.change > 0 ? c.a1 : c.textMuted }]}>
                  {`${cmp.change > 0 ? "+" : ""}${cmp.change}% objętości vs ostatnio`}
                </Text>
              ) : null}
            </View>
            );
          })}
        </View>

      </ScrollView>
      <Button fullWidth testID="workout-summary-done" onPress={onClose}>
        Gotowe
      </Button>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: 440, marginBottom: 14 },
  cheer: { fontFamily: pwaBarlow[900], fontSize: 26, lineHeight: 30, marginBottom: 4 },
  content: { gap: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stat: { flexGrow: 1, flexBasis: "45%", borderRadius: 12, padding: 12 },
  statValue: { fontFamily: fonts.dmSans[700], fontSize: 20, marginTop: 2 },
  heading: { fontFamily: fonts.dmSans[700], fontSize: typeScale.label, letterSpacing: 0.55, textTransform: "uppercase", marginTop: 6 },
  list: { gap: 8 },
  row: { borderRadius: 12, padding: 12 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  name: { fontFamily: fonts.dmSans[600], fontSize: 14 },
  badge: { fontFamily: fonts.dmSans[700], fontSize: typeScale.label, textTransform: "uppercase", letterSpacing: 0.5, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, overflow: "hidden" },
  meta: { fontFamily: fonts.dmSans[400], fontSize: 12, marginTop: 2 },
});
