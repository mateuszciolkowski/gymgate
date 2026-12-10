import type { Workout } from "@/types";
import { fmtDate, fmtDuration } from "./formatters";

interface WorkoutSummaryCardProps {
  workout: Workout;
  onOpenNotes: () => void;
}

/** Completed workout header: duration, date, gym and notes. */
export function WorkoutSummaryCard({ workout, onOpenNotes }: WorkoutSummaryCardProps) {
  return (
    <div
      className="mb-4 rounded-2xl p-4 sm:p-5"
      style={{
        background: "var(--gg-surface)",
        border: "1px solid var(--gg-border)",
        boxShadow: "var(--gg-shadow)",
      }}
    >
      <div className="flex justify-between items-center mb-2 num-tabular">
        <span className="text-[13px]" style={{ color: "var(--gg-text-muted)" }}>Czas treningu</span>
        <span className="text-[14px] font-bold" style={{ color: "var(--gg-a2)" }}>{fmtDuration(workout.durationSeconds)}</span>
      </div>
      <div className="flex justify-between items-center mb-2 num-tabular">
        <span className="text-[13px]" style={{ color: "var(--gg-text-muted)" }}>Data i godzina</span>
        <span className="text-[13px] font-semibold" style={{ color: "var(--gg-text)" }}>{fmtDate(workout.workoutDate)}</span>
      </div>
      {workout.gymName && (
        <div className="flex justify-between items-center mt-2">
          <span className="text-[13px]" style={{ color: "var(--gg-text-muted)" }}>Siłownia</span>
          <span className="text-[13px] font-semibold" style={{ color: "var(--gg-text)" }}>{workout.gymName}</span>
        </div>
      )}
      {workout.workoutNotes && (
        <div
          onClick={() => onOpenNotes()}
          className="mt-3 pt-3 border-t cursor-pointer"
          style={{ borderColor: "var(--gg-border)" }}
          title="Kliknij, aby edytować notatki"
        >
          <span className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--gg-text-muted)" }}>Notatki</span>
          <p className="text-[13px] m-0 whitespace-pre-wrap leading-relaxed" style={{ color: "var(--gg-text)" }}>{workout.workoutNotes}</p>
        </div>
      )}
    </div>
  );
}
