import { useEffect } from "react";
import { useData } from "@/contexts/data";
import { nameByReady } from "@/utils/gymMachines";
import { machineOfChoice, type ReadyMachine, type StationExercise } from "@/utils/myMachines";
import { useMyMachines } from "./useMyMachines";

/** At an exercise on a machine without a name: takes a ready one by itself (ADR 168), or tells which ones it may be (ADR 169). Shows nothing. */
export function DefaultMachine({ gymId, exercise, onUnsure }: { gymId: string; exercise: StationExercise; onUnsure: (machines: ReadyMachine[]) => void }) {
  const { isLoading } = useData();
  const { machines } = useMyMachines();
  const trained = machineOfChoice(machines, { rowId: null, label: "" }, gymId, exercise).exercises.some((e) => e.last);
  useEffect(() => {
    // Before the history is there nobody knows whether there are results.
    if (isLoading) return;
    let alive = true;
    void nameByReady(gymId, exercise, trained).then((unsure) => alive && onUnsure(unsure));
    return () => {
      alive = false;
    };
    // The exercise is a new object after every change of the workout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gymId, exercise.id, trained, isLoading]);
  return null;
}
