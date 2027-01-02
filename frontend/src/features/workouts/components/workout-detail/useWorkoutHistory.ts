import { useMemo } from "react";
import type { Workout } from "@/types";
import { useAuth } from "@/contexts/AuthContext";
import { useGymMachines } from "@/utils/gymMachines";
import { gymNamesById } from "@/utils/gymSearch";
import { useGyms } from "@/utils/gyms";
import { timedStats } from "@/utils/timedSets";
import { computePreviousSets } from "@/utils/previousSets";
import { waitingTips } from "@/utils/coachTip";
import { exerciseHistory } from "@/utils/progression";
import { loadWeightStep } from "@/utils/progressionStore";
import { machineContext, type ItemMachineView } from "@/utils/machineSetups";

/**
 * Earlier sessions of this workout's exercises: last sets, same-numbered previous sets and, while in progress, the
 * progression history; and the machine of each machine-type item (#304), whose setup also narrows the first two.
 */
export function useWorkoutHistory(workouts: Workout[], workoutId: string, workout: Workout | null | undefined) {
  const machines = useGymMachines();
  const gyms = useGyms();
  const { user } = useAuth();
  const defaultGymId = user?.defaultGymId ?? null;
  const machine = useMemo(() => {
    if (!workout) return null;
    const gymNames = gymNamesById(gyms);
    if (workout.gymId && workout.gymName && !gymNames[workout.gymId]) gymNames[workout.gymId] = workout.gymName;
    return machineContext({ workout, workouts, machines, gymNames, defaultGymId, step: loadWeightStep(), now: new Date().toISOString() });
  }, [workout, workouts, machines, gyms, defaultGymId]);
  const { latestSetsByExerciseId, previousSetsByExerciseId, previousTimesByExerciseId } = useMemo(
    () => computePreviousSets(workouts, workoutId, machine?.setupOf, machine?.currentSetupOf),
    [workouts, workoutId, machine],
  );
  const timesByExerciseId = useMemo(() => timedStats(workouts), [workouts]);
  const draftDate = workout?.status === "DRAFT" ? workout.workoutDate : null;
  const historyByExerciseId = useMemo(
    () => (draftDate ? exerciseHistory(workouts, { id: workoutId, workoutDate: draftDate }, machine?.setupOf, machine?.currentSetupOf, machine?.elsewhereOf) : null),
    [workouts, workoutId, draftDate, machine],
  );
  // What the coach asks for (ADR 177) is for the workout in progress only.
  const coachTips = useMemo(() => (draftDate ? waitingTips(user?.coachTips, workouts) : undefined), [draftDate, user?.coachTips, workouts]);
  const machineByItemId = machine?.items ?? new Map<string, ItemMachineView>();
  return { latestSetsByExerciseId, previousSetsByExerciseId, previousTimesByExerciseId, timesByExerciseId, historyByExerciseId, coachTips, machineByItemId, gymId: machine?.gymId ?? null };
}
