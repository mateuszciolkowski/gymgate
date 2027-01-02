import { Pressable, StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { fmtDate, fmtDuration } from "@/domain/formatters";
import type { Workout } from "@/domain/types";
import { recordText, type WorkoutRecord } from "@/domain/workoutSummary";
import { fonts, tabularNums, toBoxShadow, useTheme } from "@/theme";
import { Button, Icon } from "@/ui";
import { notesStyles } from "./notesStyles";

interface Props {
  workout: Workout;
  records: readonly WorkoutRecord[];
  editMode: boolean;
  onStartEdit: () => void;
  onOpenNotes: () => void;
  onOpenDetails: () => void;
}

function EditRow({ label, value, testID, last = false, onPress }: { label: string; value: string | null; testID: string; last?: boolean; onPress: () => void }) {
  const c = useTheme().theme.colors;
  return (
    <Pressable accessibilityRole="button" testID={testID} onPress={onPress} style={[styles.editRow, !last && { borderBottomWidth: 1, borderBottomColor: c.border }]}>
      <Text style={[styles.summaryLabel, { color: c.textMuted }]}>{label}</Text>
      <View style={styles.editValue}>
        <Text numberOfLines={2} style={[styles.summaryValue, styles.editText, { color: value ? c.text : c.a2 }]}>{value ?? "Dodaj"}</Text>
        <Icon name="chevronRight" size={14} color={c.textMuted} />
      </View>
    </Pressable>
  );
}

/** Completed workout header: duration, gym, records (#501) and notes; in the edit mode every detail is a row to tap (#721, PWA WorkoutSummaryCard). */
export function WorkoutSummaryCard({ workout, records, editMode, onStartEdit, onOpenNotes, onOpenDetails }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  if (editMode) {
    return (
      <View testID="workout-edit-rows" style={[styles.summary, styles.editCard, { backgroundColor: c.surface, borderColor: c.border, boxShadow: toBoxShadow(theme.shadow) }]}>
        <EditRow testID="edit-row-name" label="Nazwa" value={workout.workoutName || null} onPress={onOpenDetails} />
        <EditRow testID="edit-row-date" label="Data" value={fmtDate(workout.workoutDate)} onPress={onOpenDetails} />
        <EditRow testID="edit-row-time" label="Czas treningu" value={workout.durationSeconds ? fmtDuration(workout.durationSeconds) : null} onPress={onOpenDetails} />
        <EditRow testID="edit-row-gym" label="Siłownia" value={workout.gymName || null} onPress={onOpenDetails} />
        <EditRow testID="edit-row-notes" label="Notatki" value={workout.workoutNotes || null} last onPress={onOpenNotes} />
      </View>
    );
  }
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
        <View style={[styles.summaryRow, { marginTop: 8, gap: 12 }]}>
          <Text style={[styles.summaryLabel, { color: c.textMuted }]}>Siłownia</Text>
          <Text style={[styles.summaryValue, { color: workout.gymName ? c.text : c.textMuted, flexShrink: 1 }]}>{workout.gymName || "Nie podano"}</Text>
        </View>
        <Button testID="workout-start-edit" variant="secondary" fullWidth onPress={onStartEdit} style={{ marginTop: 12 }}>
          Edytuj trening
        </Button>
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
  editCard: { paddingVertical: 4 },
  editRow: { minHeight: 48, paddingVertical: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  editValue: { flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  editText: { flexShrink: 1, textAlign: "right" },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  summaryLabel: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5 },
  summaryDuration: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  summaryValue: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 19.5 },
  records: { gap: 4 },
  record: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  recordName: { flexShrink: 1 },
  summaryNotes: { marginTop: 12, paddingTop: 12, borderTopWidth: 1 },
});
