import type { Workout, WorkoutPlanItem } from "@/types";
import { WorkoutMuscleMap } from "@/components/muscles/MuscleMap";
import { WorkoutSummaryCard } from "./WorkoutSummaryCard";
import { PlanBanner } from "./PlanBanner";

interface WorkoutOverviewProps {
  workout: Workout;
  /** The workout's plan is active: the plan banner shows (in progress only). */
  hasPlan: boolean;
  nextFromPlan: WorkoutPlanItem | null;
  onOpenNotes: () => void;
  onAddFromPlan: (exerciseId: string) => void;
  onSkipPlanExercise: (exerciseId: string) => void;
}

/** Under the top bar: the notes and a missing plan exercise while in progress; summary card and muscle map once finished. */
export function WorkoutOverview({
  workout,
  hasPlan,
  nextFromPlan,
  onOpenNotes,
  onAddFromPlan,
  onSkipPlanExercise,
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
      {/* Workout notes display in active workout */}
      {workout.workoutNotes && (
        <div
          onClick={() => onOpenNotes()}
          className="gg-banner gg-look-panel mb-3 rounded-xl p-3.5 cursor-pointer transition-colors"
          title="Kliknij, aby edytować notatki do sesji"
        >
          <span className="text-label font-bold block mb-1" style={{ color: "var(--gg-text-muted)" }}>
            Notatki do treningu
          </span>
          <p className="text-[13px] m-0 font-medium whitespace-pre-wrap leading-relaxed" style={{ color: "var(--gg-text)" }}>
            {workout.workoutNotes}
          </p>
        </div>
      )}
      {/* An empty workout has its own two buttons for the plan (ADR 083). */}
      {hasPlan && nextFromPlan && workout.items.length > 0 && <PlanBanner next={nextFromPlan} onAdd={onAddFromPlan} onSkip={onSkipPlanExercise} />}
    </>
  );
}
