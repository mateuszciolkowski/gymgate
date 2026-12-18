import type { Workout, WorkoutItem } from "@/domain/types";
import { loadBodyGender } from "@/features/settings/progressionStore";
import { WorkoutMuscleMap } from "@/ui";
import { PlanBanner } from "./PlanBanner";
import { WorkoutSummaryCard } from "./WorkoutSummaryCard";
import { WorkoutTimerCard } from "./WorkoutTimerCard";

/** Under the top bar: timer and plan banner while in progress; summary card and muscle map once finished (PWA WorkoutOverview). */
export function WorkoutOverview({
  workout,
  items,
  planProgress,
  nextName,
  onOpenNotes,
  onOpenPlanChecklist,
  onAddNext,
  onSkipNext,
  remainingCount,
  onAddAll,
}: {
  workout: Workout;
  /** The visible items, for the muscle map. */
  items: WorkoutItem[];
  /** Null without a plan: no plan progress and no plan banner. */
  planProgress: { done: number; total: number } | null;
  nextName: string | null;
  onOpenNotes: () => void;
  onOpenPlanChecklist: () => void;
  onAddNext: () => void;
  onSkipNext: () => void;
  remainingCount: number;
  onAddAll: () => void;
}) {
  if (workout.status === "COMPLETED") {
    return (
      <>
        <WorkoutSummaryCard workout={workout} onOpenNotes={onOpenNotes} />
        {/* Not while training: the owner wants the screen free of it (D-58). */}
        <WorkoutMuscleMap items={items} gender={loadBodyGender()} />
      </>
    );
  }
  return (
    <>
      <WorkoutTimerCard
        workout={workout}
        planProgress={planProgress}
        onOpenNotes={onOpenNotes}
        onOpenPlanChecklist={onOpenPlanChecklist}
      />
      {planProgress ? <PlanBanner nextName={nextName} onAdd={onAddNext} onSkip={onSkipNext} remainingCount={remainingCount} onAddAll={onAddAll} /> : null}
    </>
  );
}
