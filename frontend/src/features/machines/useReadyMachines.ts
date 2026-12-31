import { useEffect, useState } from "react";
import { loadReadyMachines, useGymMachines } from "@/utils/gymMachines";
import { gymNamesById } from "@/utils/gymSearch";
import { useGyms } from "@/utils/gyms";
import { readyMachines, type ReadyMachine, type StationExercise } from "@/utils/myMachines";

/** The ready machines for these exercises at the gym (ADR 167); empty without a network. `except`: the machine being changed. */
export function useReadyMachines(gymId: string, exercises: readonly StationExercise[], except?: string | null) {
  const rows = useGymMachines();
  const names = gymNamesById(useGyms());
  const [ready, setReady] = useState<ReadyMachine[]>([]);
  useEffect(() => {
    let alive = true;
    // Only a help: without it the user adds their own.
    loadReadyMachines(gymId).then((list) => alive && setReady(list), () => {});
    return () => {
      alive = false;
    };
  }, [gymId]);
  return { ...readyMachines(ready, { gymId, exercises, machines: rows.filter((m) => m.id !== except), gymNames: names }), names };
}
