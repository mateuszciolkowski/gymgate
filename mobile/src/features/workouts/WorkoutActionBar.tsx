import { Pressable, StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { useKeyboardState } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fonts, toBoxShadow, useTheme } from "@/theme";
import { Icon, tourTarget } from "@/ui";
import { barGap } from "@/ui/navigation/BottomBar";
import { CustomTimerChip } from "./CustomTimerChip";
import { RestOfferBar } from "./RestOfferBar";
import { RestTimerChip } from "./RestTimerChip";

interface Props {
  isCompleted: boolean;
  editMode: boolean;
  /** Active workout: the rest timer (#339) and the user's own (#607) show above the bar for this workout. */
  workoutId?: string;
  /** Every exercise has its planned sets: "Zakończ trening" becomes the main action (ADR 076). */
  allDone?: boolean;
  onAddExercise: () => void;
  onFinish: () => void;
}

/**
 * Active workout: a floating bar at the bottom of the screen with "Dodaj ćwiczenie" / "Zakończ trening", in place of
 * the tab bar and hidden while the keyboard is open (#206, PWA WorkoutActionBar). Edit mode of a completed workout:
 * "Dodaj ćwiczenie" under the list.
 */
export function WorkoutActionBar({ isCompleted, editMode, workoutId, allDone = false, onAddExercise, onFinish }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardState((s) => s.isVisible);
  const add = (
    <Pressable
      {...tourTarget("add")}
      accessibilityRole="button"
      testID="add-exercise"
      onPress={onAddExercise}
      style={({ pressed }) => [
        styles.action,
        { backgroundColor: c.surface, borderColor: c.borderMed, borderWidth: 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
      ]}
    >
      <Icon name="plusLines" size={15} strokeWidth={2.5} color={c.text} />
      <Text style={[styles.actionText, { color: c.text }]}>Dodaj ćwiczenie</Text>
    </Pressable>
  );

  if (isCompleted) return editMode ? <View style={styles.wide}>{add}</View> : null;
  if (keyboard) return null;
  return (
    <View pointerEvents="box-none" style={[styles.outer, { paddingBottom: barGap(insets.bottom) }]}>
      {workoutId ? <CustomTimerChip workoutId={workoutId} /> : null}
      {workoutId ? <RestOfferBar workoutId={workoutId} /> : null}
      {workoutId ? <RestTimerChip workoutId={workoutId} /> : null}
      <View
        testID="workout-action-bar"
        style={[styles.bar, { backgroundColor: c.navBg, borderColor: c.borderMed, boxShadow: toBoxShadow(theme.shadowElevated) }]}
      >
        {add}
        <Pressable
          {...tourTarget("finish")}
          accessibilityRole="button"
          testID="finish-workout"
          onPress={onFinish}
          style={({ pressed }) => [styles.action, allDone ? { backgroundColor: c.btnBg } : { backgroundColor: c.surface, borderColor: c.borderMed, borderWidth: 1 }, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}
        >
          <Icon name="check" size={15} strokeWidth={2.5} color={allDone ? c.onAccent : c.text} />
          <Text style={[styles.actionText, { color: allDone ? c.onAccent : c.text }]}>Zakończ trening</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: 8, paddingHorizontal: 16, alignItems: "center", zIndex: 30 },
  bar: { flexDirection: "row", gap: 8, width: "100%", maxWidth: 448, borderRadius: 999, borderWidth: 1, padding: 6 },
  action: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
  },
  actionText: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  wide: { flexDirection: "row", marginTop: 12 },
});
