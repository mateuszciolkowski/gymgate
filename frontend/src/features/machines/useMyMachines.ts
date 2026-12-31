import { useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/data";
import { useGymMachines } from "@/utils/gymMachines";
import { gymSetupResults } from "@/utils/gymResults";
import { homeGymId, isMachineExercise } from "@/utils/machineRatio";
import { myMachines } from "@/utils/myMachines";

/** The user's machines per gym (ADR 165) with the rows and exercises they are made of. */
export function useMyMachines() {
  const { workouts, exercises } = useData();
  const { user } = useAuth();
  const rows = useGymMachines();
  const defaultGymId = user?.defaultGymId ?? null;
  const machines = useMemo(() => {
    const equipment = new Map(exercises.map((e) => [e.id, e.equipment]));
    const machineGym = Object.fromEntries(rows.map((m) => [m.id, m.gymId]));
    const results = gymSetupResults(workouts, homeGymId(defaultGymId, workouts), machineGym, (id) => isMachineExercise(equipment.get(id)));
    return myMachines({ results, machines: rows, exercises });
  }, [workouts, exercises, rows, defaultGymId]);
  return { machines, rows, exercises, defaultGymId };
}
