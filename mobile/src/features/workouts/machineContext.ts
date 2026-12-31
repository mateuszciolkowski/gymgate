import { recordPlace } from "@/domain/workoutSummary";
import { getProfile, listGyms, listMachines } from "@/db/repositories";
import type { Db } from "@/db/types";
import { gymNamesById } from "@/domain/gymSearch";
import { machineContext, type ItemMachineView } from "@/domain/machineSetups";
import type { Workout } from "@/domain/types";
import { loadWeightStep } from "@/features/settings/progressionStore";

/** Fingerprint of what readMachineContext reads besides workouts: machines, gym names and the default gym. */
export function machineKeyOf(db: Db, workoutGymId: string | null | undefined): string {
  const machines = listMachines(db).map((m) => JSON.stringify([m.id, m.gymId, m.name, m.ordinary, m.station, m.exerciseIds, m.thumb]));
  const gyms = listGyms(db).map((g) => `${g.id}:${g.name}:${g.street}`);
  return [workoutGymId, getProfile(db)?.defaultGymId ?? null, ...machines, ...gyms].join(",");
}

/** `machineContext` of a workout with the machines, gym names and default gym read from the database (screen, Live Activity). */
export function readMachineContext(db: Db, workout: Workout, workouts: Workout[]) {
  const gymNames = gymNamesById(listGyms(db));
  if (workout.gymId && workout.gymName && !gymNames[workout.gymId]) gymNames[workout.gymId] = workout.gymName;
  return machineContext({
    workout,
    workouts,
    machines: listMachines(db),
    gymNames,
    defaultGymId: getProfile(db)?.defaultGymId ?? null,
    step: loadWeightStep(),
    now: new Date().toISOString(),
  });
}

/** Home gym and machines from the database, for the records of exercises on machines (ADR 162). */
export const readRecordPlace = (db: Db, workouts: Workout[]) => recordPlace(getProfile(db)?.defaultGymId ?? null, workouts, listMachines(db));

/** Name and photo of the machine at the exercise: only when the user has something to tell it by (#332, ADR 165). */
export function machineChip(view: ItemMachineView | undefined): { text: string; thumb: string | null } | null {
  const choice = view?.choices.find((ch) => ch.key === view.setup);
  if (!view || !(view.gymMachineId ? view.showChip : choice?.rowId)) return null;
  // Without the gym: the workout is there.
  return { text: choice?.name ?? view.label, thumb: choice?.thumb ?? null };
}
