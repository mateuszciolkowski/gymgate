import { ExerciseGymResults } from "@/features/stats/ExerciseGymResults";
import { useExerciseHistory } from "@/features/stats/queries";
import { SessionHistoryCard } from "@/features/stats/SessionHistoryCard";
import { Modal } from "@/ui";

function History({ exerciseId }: { exerciseId: string }) {
  const { rows, sessionGyms, gymResults, gymNames, machineNames } = useExerciseHistory(exerciseId);
  return (
    <>
      <ExerciseGymResults results={gymResults} gymNames={gymNames} machineNames={machineNames} />
      <SessionHistoryCard rows={rows} exerciseId={exerciseId} gymOf={(id) => sessionGyms[id] ?? null} />
    </>
  );
}

/** "Zobacz historię" in the exercise's menu (#657, PWA ExerciseHistoryModal). Read only once it is open. */
export function ExerciseHistoryModal({ isOpen, exerciseId, name, onClose }: { isOpen: boolean; exerciseId: string; name: string; onClose: () => void }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={name} subtitle="Historia ćwiczenia">
      {isOpen ? <History exerciseId={exerciseId} /> : null}
    </Modal>
  );
}
