import type { ReactNode } from "react";
import { Pressable, StyleSheet } from "react-native";
import type { Workout, WorkoutItem } from "@/domain/types";
import type { WorkoutRecord } from "@/domain/workoutSummary";
import { loadBodyGender } from "@/features/settings/progressionStore";
import { useTheme } from "@/theme";
import { WorkoutMuscleMap } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";
import { notesStyles } from "./notesStyles";
import { WorkoutSummaryCard } from "./WorkoutSummaryCard";

/** Under the top bar: the notes and a missing plan exercise while in progress; summary card and muscle map once finished (PWA WorkoutOverview). */
export function WorkoutOverview({
  workout,
  records,
  items,
  planBanner,
  editMode,
  onStartEdit,
  onOpenNotes,
  onOpenDetails,
}: {
  workout: Workout;
  /** Records set in this workout, once it is finished (#501). */
  records: readonly WorkoutRecord[];
  /** The visible items, for the muscle map. */
  items: WorkoutItem[];
  /** The next plan exercise, when nothing in the workout is left to do (ADR 090). */
  planBanner: ReactNode;
  /** A finished workout in its edit mode (#721). */
  editMode: boolean;
  onStartEdit: () => void;
  onOpenNotes: () => void;
  /** Opens the details (name, gym, date, duration) of a finished workout. */
  onOpenDetails: () => void;
}) {
  const c = useTheme().theme.colors;
  if (workout.status === "COMPLETED") {
    return (
      <>
        <WorkoutSummaryCard workout={workout} records={records} editMode={editMode} onStartEdit={onStartEdit} onOpenNotes={onOpenNotes} onOpenDetails={onOpenDetails} />
        {/* Not while training: the owner wants the screen free of it (D-58). */}
        <WorkoutMuscleMap items={items} gender={loadBodyGender()} />
      </>
    );
  }
  return (
    <>
      {workout.workoutNotes ? (
        <Pressable
          testID="workout-notes-card"
          accessibilityRole="button"
          onPress={onOpenNotes}
          style={[styles.notesCard, { backgroundColor: c.surface, borderColor: c.border }]}
        >
          <Text style={[notesStyles.notesLabel, { color: c.textMuted }]}>Notatki do treningu</Text>
          <Text style={[notesStyles.notesText, { color: c.text }]}>{workout.workoutNotes}</Text>
        </Pressable>
      ) : null}
      {planBanner}
    </>
  );
}

const styles = StyleSheet.create({
  notesCard: { borderRadius: 12, borderWidth: 1, padding: 14, marginBottom: 12 },
});
