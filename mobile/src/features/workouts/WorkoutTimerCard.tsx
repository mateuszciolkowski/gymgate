import { Pressable, StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { fmtTimer } from "@/domain/formatters";
import type { Workout } from "@/domain/types";
import { fonts, typeScale, pwaBarlow, tabularNums, toBoxShadow, useTheme } from "@/theme";
import { Icon } from "@/ui";
import { HIT_SLOP_Y } from "@/ui/touch";
import { notesStyles } from "./notesStyles";
import { useWorkoutElapsed } from "./queries";

interface Props {
  workout: Workout;
  /** Plan progress, or null when the workout was not started from a plan. */
  planProgress: { done: number; total: number } | null;
  onOpenNotes: () => void;
  onOpenPlanChecklist: () => void;
}

/** Active (DRAFT) workout header: timer, gym, notes button, plan progress and the notes card (PWA WorkoutTimerCard). */
export function WorkoutTimerCard({ workout, planProgress, onOpenNotes, onOpenPlanChecklist }: Props) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  return (
    <>
      <View
        style={[
          styles.timerCard,
          {
            backgroundColor: c.surface,
            borderColor: c.border,
            boxShadow: toBoxShadow(theme.shadow),
          },
        ]}
      >
        <View style={styles.timerLeft}>
          <Text style={[styles.timerLabel, { color: c.textMuted }]}>Czas trwania</Text>
          <Text testID="workout-timer" style={[styles.timer, display(900), tabularNums, { color: c.text }]}>
            <WorkoutTimerText workout={workout.status === "DRAFT" ? workout : null} />
          </Text>
          {workout.gymName ? (
            <View style={styles.gymRow}>
              <Text style={[styles.gym, { backgroundColor: c.surface2, color: c.textSub }]}>
                {workout.gymName}
              </Text>
            </View>
          ) : null}
        </View>
        <View style={styles.timerRight}>
          <Pressable hitSlop={HIT_SLOP_Y}
            accessibilityRole="button"
            testID="workout-notes"
            onPress={() => onOpenNotes()}
            style={[styles.notesButton, { backgroundColor: c.surface2 }]}
          >
            <Icon name="notes" size={13} color={c.textSub} />
            <Text style={[styles.notesButtonText, { color: c.textSub }]}>Notatki</Text>
          </Pressable>
          {planProgress ? (
            <Pressable
              testID="plan-progress-button"
              accessibilityRole="button"
              accessibilityLabel={`Plan ${planProgress.done} z ${planProgress.total}, pokaż ćwiczenia planu`}
              disabled={false}
              hitSlop={8}
              onPress={() => onOpenPlanChecklist()}
            >
              <Text
                testID="plan-progress"
                style={[
                  styles.planProgress,
                  tabularNums,
                  {
                    backgroundColor: c.activeBg,
                    borderColor: c.activeBorder,
                    color: c.activeBorder,
                  },
                ]}
              >
                Plan {planProgress.done}/{planProgress.total}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {workout.workoutNotes ? (
        <Pressable
          testID="workout-notes-card"
          onPress={() => onOpenNotes()}
          style={[styles.notesCard, { backgroundColor: c.surface, borderColor: c.border }]}
        >
          <Text style={[notesStyles.notesLabel, { color: c.textMuted }]}>Notatki do treningu</Text>
          <Text style={[notesStyles.notesText, { color: c.text }]}>{workout.workoutNotes}</Text>
        </Pressable>
      ) : null}
    </>
  );
}

/** Ticks every second on its own, so the timer does not re-render the whole workout screen (and its inputs). */
function WorkoutTimerText({ workout }: { workout: Workout | null }) {
  return <>{fmtTimer(useWorkoutElapsed(workout))}</>;
}

const styles = StyleSheet.create({
  timerCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    marginBottom: 16,
  },
  timerLeft: { flexShrink: 1 },
  timerRight: { gap: 8, flexShrink: 0 },
  notesButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  notesButtonText: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  planProgress: {
    textAlign: "center",
    fontFamily: fonts.dmSans[700],
    fontSize: typeScale.label,
    lineHeight: 16.5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
  },
  notesCard: { borderRadius: 12, borderWidth: 1, padding: 14, marginBottom: 12 },
  timerLabel: {
    fontFamily: fonts.dmSans[700],
    fontSize: typeScale.label,
    lineHeight: 16.5,
    marginBottom: 4,
  },
  timer: { fontFamily: pwaBarlow[900], fontSize: 44, lineHeight: 44, letterSpacing: -1.1 },
  gymRow: { flexDirection: "row", marginTop: 8 },
  gym: {
    fontFamily: fonts.dmSans[600],
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: "hidden",
  },
});
