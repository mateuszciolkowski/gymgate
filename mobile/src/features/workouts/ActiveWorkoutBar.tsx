import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { fmtTimer } from "@/domain/formatters";
import type { Workout } from "@/domain/types";
import { fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Button, Icon, IconButton, Modal, useOpenAfterClose } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";
import { useWorkoutElapsed } from "./queries";

interface Props {
  workout: Workout;
  /** Exercises with all planned sets, of all exercises in the workout. */
  progress: { done: number; total: number };
  onBack: () => void;
  onOpenNotes: () => void;
  /** Opens the details (name, gym, date) modal. */
  onOpenDetails: () => void;
  /** Missing for a workout without a plan. */
  onOpenPlanChecklist?: () => void;
  onDelete: () => void;
}

/** Top of a workout in progress (ADR 076, PWA ActiveWorkoutBar): the whole name, under it the timer and the exercises done, the rarer actions under "⋯". */
export function ActiveWorkoutBar({ workout, progress, onBack, onOpenNotes, onOpenDetails, onOpenPlanChecklist, onDelete }: Props) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [menuOpen, setMenuOpen] = useState(false);
  const { openAfterClose, onDismiss } = useOpenAfterClose(() => setMenuOpen(false));
  const { done, total } = progress;
  return (
    <View style={styles.root}>
      <View style={styles.row}>
        <IconButton label="Wróć" testID="workout-back" onPress={onBack}>
          <Icon name="chevronLeft" size={18} strokeWidth={2.5} color={c.textSub} />
        </IconButton>
        <View style={styles.titles}>
          <Text testID="workout-title" numberOfLines={2} accessibilityRole="header" style={[styles.title, display(800, true), { color: c.text }]}>
            {workout.workoutName || "Trening"}
          </Text>
          <View style={styles.facts}>
            <Text testID="workout-timer" style={[styles.timer, display(800), tabularNums, { color: c.text }]}>
              <WorkoutTimerText workout={workout} />
            </Text>
            {total > 0 ? (
              <Text testID="workout-progress" numberOfLines={1} style={[styles.progress, tabularNums, { color: c.textSub }]}>
                Zrobione: {done} z {total}
              </Text>
            ) : null}
          </View>
        </View>
        <IconButton label="Więcej" testID="workout-more" onPress={() => setMenuOpen(true)}>
          <Icon name="more" size={18} color={c.textSub} />
        </IconButton>
      </View>
      <Modal isOpen={menuOpen} onClose={() => setMenuOpen(false)} title={workout.workoutName || "Trening"} subtitle={workout.gymName || undefined} maxWidth="sm" onDismiss={onDismiss}>
        <View style={styles.menu}>
          {onOpenPlanChecklist ? (
            <Button variant="secondary" size="lg" fullWidth testID="plan-progress-button" onPress={() => openAfterClose(onOpenPlanChecklist)}>
              Ćwiczenia z planu
            </Button>
          ) : null}
          <Button variant="secondary" size="lg" fullWidth testID="workout-notes" onPress={() => openAfterClose(onOpenNotes)}>
            Notatki
          </Button>
          <Button variant="secondary" size="lg" fullWidth testID="workout-edit" onPress={() => openAfterClose(onOpenDetails)}>
            Edytuj szczegóły treningu
          </Button>
          {/* Apart from the everyday actions, so it is not tapped by mistake (#481). */}
          <View style={[styles.menuDanger, { borderTopColor: c.border }]}>
            <Button variant="danger" size="lg" fullWidth testID="workout-delete" onPress={() => openAfterClose(onDelete)}>
              Usuń trening
            </Button>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/** Ticks every second on its own, so the timer does not re-render the whole workout screen (and its inputs). */
function WorkoutTimerText({ workout }: { workout: Workout }) {
  return <>{fmtTimer(useWorkoutElapsed(workout))}</>;
}

const styles = StyleSheet.create({
  root: { marginBottom: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  titles: { flex: 1, minWidth: 0 },
  title: { fontFamily: pwaBarlow[800], fontSize: 18, lineHeight: 23 },
  facts: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 12, marginTop: 2 },
  progress: { fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 20 },
  timer: { fontFamily: pwaBarlow[800], fontSize: 20, lineHeight: 26 },
  menu: { gap: 10 },
  menuDanger: { marginTop: 12, paddingTop: 20, borderTopWidth: 1 },
});
