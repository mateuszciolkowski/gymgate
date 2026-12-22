import { Pressable, StyleSheet } from "react-native";
import type { Workout, WorkoutItem } from "@/domain/types";
import { loadBodyGender } from "@/features/settings/progressionStore";
import { useTheme } from "@/theme";
import { WorkoutMuscleMap } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";
import { notesStyles } from "./notesStyles";
import { PlanBanner } from "./PlanBanner";
import { WorkoutSummaryCard } from "./WorkoutSummaryCard";

/** Under the top bar: the notes and a missing plan exercise while in progress; summary card and muscle map once finished (PWA WorkoutOverview). */
export function WorkoutOverview({
  workout,
  items,
  nextName,
  onOpenNotes,
  onAddNext,
  onSkipNext,
}: {
  workout: Workout;
  /** The visible items, for the muscle map. */
  items: WorkoutItem[];
  /** The plan exercise still to add, if any. */
  nextName: string | null;
  onOpenNotes: () => void;
  onAddNext: () => void;
  onSkipNext: () => void;
}) {
  const c = useTheme().theme.colors;
  if (workout.status === "COMPLETED") {
    return (
      <>
        <WorkoutSummaryCard workout={workout} onOpenNotes={onOpenNotes} />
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
      {/* An empty workout has its own two buttons for the plan (ADR 083). */}
      {nextName !== null && workout.items.length > 0 ? <PlanBanner nextName={nextName} onAdd={onAddNext} onSkip={onSkipNext} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  notesCard: { borderRadius: 12, borderWidth: 1, padding: 14, marginBottom: 12 },
});
