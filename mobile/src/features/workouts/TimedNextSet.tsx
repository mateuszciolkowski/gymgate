import { useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import type { WorkoutItem } from "@/domain/types";
import { countedSeconds, firstGoal } from "@/domain/setCount";
import { timedSets, timeGoal, timeResult, type TimeResult, workSets } from "@/domain/timedSets";
import type { WeightUnit } from "@/domain/weightUnit";
import { fonts, useTheme } from "@/theme";
import { HIT_SLOP_Y } from "@/ui/touch";
import { SetEditor } from "./SetEditor";
import { endSetCount, loadSetGoal, saveSetGoal, startSetCount, useSetCount } from "./setCountStore";
import { TimedGoalStep } from "./TimedGoalStep";
import { TimedSetRow } from "./TimedSetRow";

interface TimedNextSetProps {
  item: WorkoutItem;
  /** Place of the exercise on the screen, for the test ids. */
  number: number;
  /** Planned sets. */
  limit: number;
  /** Timed sets of the last workout. */
  previous?: TimeResult[];
  /** A finished workout is only corrected: nothing is counted there. */
  canCount: boolean;
  bodyweight: boolean;
  unit: WeightUnit;
  onUnitChange: (unit: WeightUnit) => void;
  onAdd: (weight: number, seconds: number) => void;
}

/** What comes after the saved sets of an exercise measured in time (#591, PWA TimedNextSet): the row to count or type, the editor, or "+ Dodaj serię". */
export function TimedNextSet({ item, number, limit, previous, canCount, bodyweight, unit, onUnitChange, onAdd }: TimedNextSetProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [typing, setTyping] = useState(false);
  const [more, setMore] = useState(false);
  // The target being set after "Licz czas"; null = the step is closed.
  const [goal, setGoal] = useState(() => (canCount ? loadSetGoal(item.workoutId, item.exerciseId) : null));
  const closeGoal = () => {
    setGoal(null);
    saveSetGoal(item.workoutId, item.exerciseId, null);
  };
  const running = useSetCount();
  const count = canCount && running?.workoutId === item.workoutId && running.exerciseId === item.exerciseId ? running : null;
  const done = timedSets(item.sets).map(timeResult);
  const last = previous?.[done.length] ?? previous?.[previous.length - 1] ?? null;
  const weight = (done[done.length - 1] ?? last)?.weight ?? 0;
  const setNumber = workSets(item.sets).length + 1;

  const add = (kg: number, seconds: number) => {
    setMore(false);
    setTyping(false);
    onAdd(kg, seconds);
  };

  if (typing) {
    return (
      <SetEditor
        timed
        testIDPrefix="draft"
        setNumber={setNumber}
        initialWeight={String(weight)}
        initialReps={last ? String(last.seconds) : ""}
        bodyweight={bodyweight}
        unit={unit}
        onUnitChange={onUnitChange}
        onConfirm={add}
        onCancel={() => setTyping(false)}
      />
    );
  }
  if (!count && goal === null && !more && setNumber > limit) {
    return (
      <Pressable
        hitSlop={HIT_SLOP_Y}
        accessibilityRole="button"
        testID={`add-set-${number}`}
        onPress={() => setMore(true)}
        style={[styles.more, { backgroundColor: c.surface2, borderColor: c.borderMed }]}
      >
        <Text style={[styles.moreText, { color: c.a2 }]}>+ Dodaj serię</Text>
      </Pressable>
    );
  }
  return (
    <TimedSetRow
      setNumber={setNumber}
      limit={limit}
      last={last}
      weight={weight}
      count={count}
      onCount={canCount ? () => setGoal(firstGoal(timeGoal(previous, done.length + 1))) : undefined}
      step={goal !== null && (
        <TimedGoalStep
          goal={goal}
          workoutId={item.workoutId}
          exerciseId={item.exerciseId}
          onStart={(seconds) => {
            closeGoal();
            startSetCount({ workoutId: item.workoutId, exerciseId: item.exerciseId, goal: seconds, weight });
          }}
          onCancel={closeGoal}
        />
      )}
      onStop={() => {
        if (!count) return;
        const seconds = countedSeconds(count, Date.now());
        endSetCount();
        add(count.weight, seconds);
      }}
      onCancel={endSetCount}
      onOwn={() => setTyping(true)}
      ownTestID={`add-set-${number}`}
      unit={unit}
    />
  );
}

const styles = StyleSheet.create({
  more: { minHeight: 40, marginTop: 12, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center", paddingVertical: 10 },
  moreText: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
});
