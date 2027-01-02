import type { ReactNode } from "react";
import type { Workout } from "@/types";
import type { WorkoutRecord } from "@/utils/workoutSummary";
import { WorkoutMuscleMap } from "@/components/muscles/MuscleMap";
import { WorkoutSummaryCard } from "./WorkoutSummaryCard";

interface WorkoutOverviewProps {
  workout: Workout;
  /** Records set in this workout, once it is finished (#501). */
  records: readonly WorkoutRecord[];
  /** The next plan exercise, when nothing in the workout is left to do (ADR 090). */
  planBanner: ReactNode;
  /** A finished workout in its edit mode (#721). */
  isEditMode: boolean;
  onStartEdit: () => void;
  onOpenNotes: () => void;
  /** Opens the details (name, gym, date, duration) of a finished workout. */
  onOpenDetails: () => void;
}

/** Under the top bar: the notes and a missing plan exercise while in progress; summary card and muscle map once finished. */
export function WorkoutOverview({
  workout,
  records,
  planBanner,
  isEditMode,
  onStartEdit,
  onOpenNotes,
  onOpenDetails,
}: WorkoutOverviewProps) {
  if (workout.status === "COMPLETED") {
    return (
      <>
        <WorkoutSummaryCard workout={workout} records={records} isEditMode={isEditMode} onStartEdit={onStartEdit} onOpenNotes={onOpenNotes} onOpenDetails={onOpenDetails} />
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
          title="Edytuj notatki do treningu"
        >
          <span className="text-label font-bold block mb-1" style={{ color: "var(--gg-text-muted)" }}>
            Notatki do treningu
          </span>
          <p className="text-[13px] m-0 font-medium whitespace-pre-wrap leading-relaxed" style={{ color: "var(--gg-text)" }}>
            {workout.workoutNotes}
          </p>
        </div>
      )}
      {planBanner}
    </>
  );
}
