import { useAuth } from "@/contexts/AuthContext";
import { isRetryable } from "@/utils/account";
import { parseBodyWeights } from "@/utils/bodyWeight";
import { showRetryToast, showToast } from "@/utils/toast";
import { localDayString } from "@/utils/workoutDates";

/** The account's body weight log (ADR 038), today's day and a save that offers "Ponów" when the request fails. */
export function useBodyWeight() {
  const { user, saveBodyWeight } = useAuth();
  const save = (change: { date: string; kg: number | null }) => {
    saveBodyWeight(change).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : "Nie udało się zapisać wagi";
      if (isRetryable(error)) showRetryToast(message, () => save(change));
      else showToast(message);
    });
  };
  return { log: parseBodyWeights(user?.bodyWeights), today: localDayString(new Date()), save };
}
