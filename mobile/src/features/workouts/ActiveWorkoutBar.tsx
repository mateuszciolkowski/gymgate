import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { fmtTimer } from "@/domain/formatters";
import type { Workout } from "@/domain/types";
import { fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Button, Icon, IconButton, Modal } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";
import { useWorkoutElapsed } from "./queries";

interface Props {
  workout: Workout;
  /** Exercises with all planned sets, of all exercises in the workout; how full each one's part of the bar is (0–1). */
  progress: { done: number; total: number; parts: number[] };
  onBack: () => void;
  onOpenNotes: () => void;
  /** Opens the details (name, gym, date) modal. */
  onOpenDetails: () => void;
  /** Missing for a workout without a plan. */
  onOpenPlanChecklist?: () => void;
  onDelete: () => void;
}

/** Top of a workout in progress (ADR 076, PWA ActiveWorkoutBar): name, exercises done and the timer in one row, the rarer actions under "⋯". */
export function ActiveWorkoutBar({ workout, progress, onBack, onOpenNotes, onOpenDetails, onOpenPlanChecklist, onDelete }: Props) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [menuOpen, setMenuOpen] = useState(false);
  // The next window opens only once the menu is gone (iOS cannot present it during the fade-out); at the latest after 400 ms.
  const pendingOpen = useRef<(() => void) | null>(null);
  const flushOpen = () => {
    const open = pendingOpen.current;
    pendingOpen.current = null;
    open?.();
  };
  const openAfterClose = (open: () => void) => {
    pendingOpen.current = open;
    setMenuOpen(false);
    setTimeout(flushOpen, 400);
  };
  const { done, total, parts } = progress;
  return (
    <View style={styles.root}>
      <View style={styles.row}>
        <IconButton label="Wróć" testID="workout-back" onPress={onBack}>
          <Icon name="chevronLeft" size={18} strokeWidth={2.5} color={c.textSub} />
        </IconButton>
        <View style={styles.titles}>
          <Text numberOfLines={1} accessibilityRole="header" style={[styles.title, display(800, true), { color: c.text }]}>
            {workout.workoutName || "Trening"}
          </Text>
          {total > 0 ? (
            <Text testID="workout-progress" numberOfLines={1} style={[styles.progress, tabularNums, { color: c.textMuted }]}>
              {done} z {total} {total === 1 ? "ćwiczenia" : "ćwiczeń"} zrobione
            </Text>
          ) : null}
        </View>
        <Text testID="workout-timer" style={[styles.timer, display(800), tabularNums, { color: c.text }]}>
          <WorkoutTimerText workout={workout} />
        </Text>
        <IconButton label="Więcej" testID="workout-more" onPress={() => setMenuOpen(true)}>
          <Icon name="more" size={18} color={c.textSub} />
        </IconButton>
      </View>
      {total > 0 ? (
        <View style={styles.bar}>
          {parts.map((part, i) => (
            <View key={i} testID="workout-progress-part" style={[styles.track, { backgroundColor: c.surface3 }]}>
              <View style={[styles.fill, { width: `${part * 100}%`, backgroundColor: c.a1 }]} />
            </View>
          ))}
        </View>
      ) : null}
      <Modal isOpen={menuOpen} onClose={() => setMenuOpen(false)} title={workout.workoutName || "Trening"} subtitle={workout.gymName || undefined} maxWidth="sm" onDismiss={flushOpen}>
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
          <Button variant="danger" size="lg" fullWidth testID="workout-delete" onPress={() => openAfterClose(onDelete)}>
            Usuń trening
          </Button>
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
  title: { fontFamily: pwaBarlow[800], fontSize: 17, lineHeight: 22 },
  progress: { fontFamily: fonts.dmSans[500], fontSize: 12, lineHeight: 18 },
  timer: { fontFamily: pwaBarlow[800], fontSize: 22, lineHeight: 28 },
  bar: { flexDirection: "row", gap: 4, marginTop: 10 },
  track: { flex: 1, height: 4, borderRadius: 2, overflow: "hidden" },
  fill: { height: 4, borderRadius: 2 },
  menu: { gap: 10 },
});
