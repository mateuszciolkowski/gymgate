import { useData } from "@/contexts/data";
import type { ItemMachine } from "@/contexts/data/useWorkoutExerciseActions";
import { showToast } from "@/utils/toast";

export const WRITE_FAILED = "Nie udało się zapisać zmian";

/** Stores the item's machine; the store rolls back on a server error, this only tells the user. */
export function useSetItemMachine(itemId: string) {
  const { setItemMachine } = useData();
  return (machine: ItemMachine) => void setItemMachine(itemId, machine).catch(() => showToast(WRITE_FAILED));
}
