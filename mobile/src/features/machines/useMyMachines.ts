import { getProfile, listExercises, listGyms, listMachines, loadCompletedForStats } from "@/db/repositories";
import type { Db } from "@/db/types";
import { gymNamesById } from "@/domain/gymSearch";
import { gymSetupResults } from "@/domain/gymResults";
import { homeGymId, isMachineExercise } from "@/domain/machineRatio";
import { myMachines } from "@/domain/myMachines";
import { useDbQuery } from "@/providers";

/** The user's machines per gym (ADR 165) with the rows and exercises they are made of; local database only. */
function readMyMachines(db: Db) {
  const workouts = loadCompletedForStats(db);
  const exercises = listExercises(db);
  const rows = listMachines(db);
  const equipment = new Map(exercises.map((e) => [e.id, e.equipment]));
  const machineGym = Object.fromEntries(rows.map((m) => [m.id, m.gymId]));
  const results = gymSetupResults(workouts, homeGymId(getProfile(db)?.defaultGymId ?? null, workouts), machineGym, (id) => isMachineExercise(equipment.get(id)));
  return { machines: myMachines({ results, machines: rows, exercises }), rows, exercises, gymNames: gymNamesById(listGyms(db)) };
}

export const useMyMachines = () => useDbQuery(readMyMachines);
