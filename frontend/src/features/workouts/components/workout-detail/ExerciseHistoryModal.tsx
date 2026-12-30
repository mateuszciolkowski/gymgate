import { useCallback, useMemo } from "react";
import { Modal } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/data";
import { ExerciseGymResults } from "@/features/stats/components/ExerciseGymResults";
import { SessionHistoryCard } from "@/features/stats/components/SessionHistoryCard";
import { useGymMachines } from "@/utils/gymMachines";
import { gymLabel, gymSetupResults, itemGym, NO_GYM } from "@/utils/gymResults";
import { gymNamesById } from "@/utils/gymSearch";
import { useGyms } from "@/utils/gyms";
import { homeGymId, isMachineExercise } from "@/utils/machineRatio";

/** "Zobacz historię" in the exercise's menu (#657): the last and best set at every gym, then the earlier workouts, as in Statystyki. */
export function ExerciseHistoryModal({ exerciseId, name, onClose }: { exerciseId: string; name: string; onClose: () => void }) {
  const { workouts, exercises } = useData();
  const defaultGymId = useAuth().user?.defaultGymId ?? null;
  const gyms = useGyms();
  const machines = useGymMachines();
  const gymNames = useMemo(() => gymNamesById(gyms), [gyms]);
  const machineNames = useMemo(() => Object.fromEntries(machines.map((m) => [m.id, m.name])), [machines]);
  const machineGym = useMemo(() => Object.fromEntries(machines.map((m) => [m.id, m.gymId])), [machines]);
  const home = useMemo(() => homeGymId(defaultGymId, workouts), [defaultGymId, workouts]);
  const results = useMemo(() => {
    const onMachine = isMachineExercise(exercises.find((e) => e.id === exerciseId)?.equipment);
    return gymSetupResults(workouts, home, machineGym, () => onMachine).filter((r) => r.exerciseId === exerciseId);
  }, [workouts, exercises, home, machineGym, exerciseId]);
  const gymOf = useCallback(
    (workoutId: string) => {
      const w = workouts.find((x) => x.id === workoutId);
      const item = w?.items.find((i) => i.exerciseId === exerciseId);
      const at = w && item && itemGym(item, w.gymId, home, machineGym);
      return at && at !== NO_GYM ? gymLabel(at, gymNames) : null;
    },
    [workouts, exerciseId, home, machineGym, gymNames],
  );
  return (
    <Modal isOpen onClose={onClose} title={name} subtitle="Historia ćwiczenia" maxWidth="md">
      <div data-testid="exercise-history" className="max-h-[70dvh] overflow-y-auto">
        <ExerciseGymResults results={results} gymNames={gymNames} machineNames={machineNames} />
        <SessionHistoryCard workouts={workouts} exerciseId={exerciseId} gymOf={gymOf} />
      </div>
    </Modal>
  );
}
