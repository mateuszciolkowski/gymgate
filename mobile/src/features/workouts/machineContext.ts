import { getProfile, listGyms, listMachines } from "@/db/repositories";
import type { Db } from "@/db/types";
import { gymNamesById } from "@/domain/gymSearch";
import { machineContext } from "@/domain/machineSetups";
import type { Workout } from "@/domain/types";
import { loadWeightStep } from "@/features/settings/progressionStore";

/** Fingerprint of what readMachineContext reads besides workouts: machines, gym names and the default gym. */
export function machineKeyOf(db: Db, workoutGymId: string | null | undefined): string {
  const machines = listMachines(db).map((m) => `${m.id}:${m.gymId}:${m.name}`);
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

