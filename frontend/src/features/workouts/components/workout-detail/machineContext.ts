import { useData } from "@/contexts/data";
import type { ItemMachine } from "@/contexts/data/useWorkoutExerciseActions";
import type { ItemMachineView } from "@/utils/machineSetups";
import { showToast } from "@/utils/toast";

export const WRITE_FAILED = "Nie udało się zapisać zmian";

/** Stores the item's machine; the store rolls back on a server error, this only tells the user. */
export function useSetItemMachine(itemId: string) {
  const { setItemMachine } = useData();
  return (machine: ItemMachine) => void setItemMachine(itemId, machine).catch(() => showToast(WRITE_FAILED));
}

/** Name and photo of the machine at the exercise: only when the user has something to tell it by (#332, ADR 165). */
export function machineChip(view: ItemMachineView | undefined): { text: string; thumb: string | null } | null {
  const choice = view?.choices.find((c) => c.key === view.setup);
  if (!view || !(view.gymMachineId ? view.showChip : choice?.rowId)) return null;
  // Without the gym: the workout is there.
  return { text: choice?.name ?? view.label, thumb: choice?.thumb ?? null };
}
