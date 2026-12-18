import type { Workout, WorkoutPlanItem } from "@/types";
import { WorkoutMuscleMap } from "@/components/muscles/MuscleMap";
import { WorkoutTimerCard } from "./WorkoutTimerCard";
import { WorkoutSummaryCard } from "./WorkoutSummaryCard";
import { PlanBanner } from "./PlanBanner";

interface WorkoutOverviewProps {
  workout: Workout;
  elapsed: number;
  /** The workout's plan is active: the plan banner shows (in progress only). */
  hasPlan: boolean;
  planProgress: { done: number; total: number } | null;
  nextFromPlan: WorkoutPlanItem | null;
  onOpenNotes: () => void;
  onOpenPlanChecklist: () => void;
  onAddFromPlan: (exerciseId: string) => void;
  onSkipPlanExercise: (exerciseId: string) => void;
  remainingFromPlan: number;
  onAddAllFromPlan: () => void;
}

/** Under the top bar: timer and plan banner while in progress; summary card and muscle map once finished. */
export function WorkoutOverview({
  workout,
  elapsed,
  hasPlan,
  planProgress,
  nextFromPlan,
  onOpenNotes,
  onOpenPlanChecklist,
  onAddFromPlan,
  onSkipPlanExercise,
  remainingFromPlan,
  onAddAllFromPlan,
}: WorkoutOverviewProps) {
  if (workout.status === "COMPLETED") {
    return (
      <>
        <WorkoutSummaryCard workout={workout} onOpenNotes={onOpenNotes} />
        {/* Not while training: the owner wants the screen free of it (D-58). */}
        <WorkoutMuscleMap items={workout.items} />
      </>
    );
  }
  return (
    <>
      <WorkoutTimerCard
        workout={workout}
        elapsed={elapsed}
        planProgress={planProgress}
        onOpenNotes={onOpenNotes}
        onOpenPlanChecklist={onOpenPlanChecklist}
      />
      {hasPlan && <PlanBanner next={nextFromPlan} onAdd={onAddFromPlan} onSkip={onSkipPlanExercise} remainingCount={remainingFromPlan} onAddAll={onAddAllFromPlan} />}
    </>
  );
}
