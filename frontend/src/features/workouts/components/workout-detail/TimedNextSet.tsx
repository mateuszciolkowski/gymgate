import { useState } from "react";
import type { WorkoutItem } from "@/types";
import { countedSeconds, firstGoal } from "@/utils/setCount";
import { timedSets, timeGoal, timeResult, type TimeResult, workSets } from "@/utils/timedSets";
import type { WeightUnit } from "@/utils/weightUnit";
import { SetEditor } from "./SetEditor";
import { endSetCount, loadSetGoal, saveSetGoal, startSetCount, useSetCount } from "./setCountStore";
import { TimedGoalStep } from "./TimedGoalStep";
import { TimedSetRow } from "./TimedSetRow";

interface TimedNextSetProps {
  item: WorkoutItem;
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

/** What comes after the saved sets of an exercise measured in time (#591): the row to count or type, the editor, or "+ Dodaj serię". */
export function TimedNextSet({ item, limit, previous, canCount, bodyweight, unit, onUnitChange, onAdd }: TimedNextSetProps) {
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
        setNumber={setNumber}
        defaultWeight={String(weight)}
        defaultReps={last ? String(last.seconds) : ""}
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
      <button
        type="button"
        onClick={() => setMore(true)}
        className="gg-btn-secondary w-full mt-3 py-2.5 rounded-xl text-[13px] font-bold cursor-pointer transition-all active:scale-[0.98]"
        style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border-med)", color: "var(--gg-a2)" }}
      >
        + Dodaj serię
      </button>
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
      unit={unit}
    />
  );
}
