import { Pressable, StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { fmtDate, fmtDuration } from "@/domain/formatters";
import type { Workout } from "@/domain/types";
import { recordText, type WorkoutRecord } from "@/domain/workoutSummary";
import { fonts, tabularNums, toBoxShadow, useTheme } from "@/theme";
import { notesStyles } from "./notesStyles";

interface Props {
  workout: Workout;
  records: readonly WorkoutRecord[];
  onOpenNotes: () => void;
}

/** Completed workout header: duration, date, gym, records (#501) and notes (PWA WorkoutSummaryCard). */
export function WorkoutSummaryCard({ workout, records, onOpenNotes }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
      <View
        style={[
          styles.summary,
          {
            backgroundColor: c.surface,
            borderColor: c.border,
            boxShadow: toBoxShadow(theme.shadow),
          },
        ]}
        testID="workout-summary"
      >
        <View style={styles.summaryRow}>
          <Text style={[styles.summaryLabel, { color: c.textMuted }]}>Czas treningu</Text>
          <Text style={[styles.summaryDuration, tabularNums, { color: c.a2 }]}>
            {workout.durationSeconds ? fmtDuration(workout.durationSeconds) : "Brak danych"}
          </Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={[styles.summaryLabel, { color: c.textMuted }]}>Data i godzina</Text>
          <Text style={[styles.summaryValue, tabularNums, { color: c.text }]}>
            {fmtDate(workout.workoutDate)}
          </Text>
        </View>
        {workout.gymName ? (
          <View style={[styles.summaryRow, { marginTop: 8 }]}>
            <Text style={[styles.summaryLabel, { color: c.textMuted }]}>Siłownia</Text>
            <Text style={[styles.summaryValue, { color: c.text }]}>{workout.gymName}</Text>
          </View>
        ) : null}
        {records.length > 0 ? (
          <View testID="summary-records" style={[styles.summaryNotes, styles.records, { borderTopColor: c.border }]}>
            <Text accessibilityRole="header" style={[notesStyles.notesLabel, { color: c.medal }]}>{records.length === 1 ? "Nowy rekord" : "Nowe rekordy"}</Text>
            {records.map((r) => {
              const exercise = workout.items.find((i) => i.exerciseId === r.exerciseId)?.exercise;
              return (
                <View key={r.exerciseId} style={styles.record}>
                  <Text style={[styles.summaryLabel, styles.recordName, { color: c.text }]}>{exercise?.name}</Text>
                  <Text style={[styles.summaryValue, tabularNums, { color: c.text }]}>{recordText(r, exercise?.equipment === "BODYWEIGHT")}</Text>
                </View>
              );
            })}
          </View>
        ) : null}
        {workout.workoutNotes ? (
          <Pressable
            testID="workout-notes-card"
            onPress={() => onOpenNotes()}
            style={[styles.summaryNotes, { borderTopColor: c.border }]}
          >
            <Text style={[notesStyles.notesLabel, { color: c.textMuted }]}>Notatki</Text>
            <Text style={[notesStyles.notesText, { color: c.text }]}>{workout.workoutNotes}</Text>
          </Pressable>
        ) : null}
      </View>
  );
}

const styles = StyleSheet.create({
  summary: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 16 },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  summaryLabel: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5 },
  summaryDuration: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  summaryValue: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 19.5 },
  records: { gap: 4 },
  record: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  recordName: { flexShrink: 1 },
  summaryNotes: { marginTop: 12, paddingTop: 12, borderTopWidth: 1 },
});
