import { useReducer } from "react";
import type { TabType } from "@/types";
import { loadTourSeen, saveTourSeen } from "@/utils/progressionStore";
import { isTabStep, STEP_TAB, isLastStep, TOUR_SKIPPED, tourCount, tourRun, tourStep, type TourContext, type TourMark, type TourTopic } from "@/utils/tour";

/** The guide's step for this account on this device (ADR 100). */
export function useTour(userId: string | undefined, context: TourContext, openTab: (tab: TabType) => void, startWorkout: () => void) {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const seen = userId ? loadTourSeen(userId) : [];
  const step = userId ? tourStep(context, seen) : null;
  const save = (marks: readonly TourMark[]) => {
    if (!userId) return;
    saveTourSeen(userId, marks);
    refresh();
  };
  const used = () => {
    if (step) save([...seen, step]);
  };
  return {
    step,
    count: step && tourCount(step, seen),
    last: step !== null && isLastStep(step, seen),
    /** The lit button was pressed; it does its own work. */
    used,
    /** "Dalej" presses what only shows something: a tab, the ready plans, a day, the window of a new workout. The rest is left for the user. */
    next: () => {
      if (step === "ready" || step === "day") {
        document.querySelector<HTMLElement>(`[data-tour~="${step}"]`)?.click();
        return; // the guide sees that press too
      }
      used();
      if (step && isTabStep(step)) openTab(STEP_TAB[step]);
      if (step === "train" && !isLastStep(step, seen)) startWorkout();
    },
    skip: () => save(TOUR_SKIPPED),
    /** "Samouczek" in Ustawienia. The workout one goes straight to a workout in progress. */
    run: (topic: TourTopic) => {
      save(tourRun(topic));
      if (topic === "workout" && context.active) startWorkout();
      else openTab("home");
    },
  };
}
