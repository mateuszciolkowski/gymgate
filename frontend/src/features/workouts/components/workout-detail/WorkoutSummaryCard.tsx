import type { Workout } from "@/types";
import { recordText, type WorkoutRecord } from "@/utils/workoutSummary";
import { fmtDuration } from "@/utils/formatDuration";
import { fmtDate } from "./formatters";

interface WorkoutSummaryCardProps {
  workout: Workout;
  records: readonly WorkoutRecord[];
  onOpenNotes: () => void;
}

/** Completed workout header: duration, date, gym, records (#501) and notes. */
export function WorkoutSummaryCard({ workout, records, onOpenNotes }: WorkoutSummaryCardProps) {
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
        <span className="text-[14px] font-bold" style={{ color: "var(--gg-a2)" }}>{workout.durationSeconds ? fmtDuration(workout.durationSeconds) : "Brak danych"}</span>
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
      {records.length > 0 && (
        <div data-testid="summary-records" className="mt-3 pt-3 border-t" style={{ borderColor: "var(--gg-border)" }}>
          <h3 className="m-0 mb-1 text-label font-bold" style={{ color: "var(--gg-medal)" }}>{records.length === 1 ? "Nowy rekord" : "Nowe rekordy"}</h3>
          <ul className="m-0 p-0 list-none flex flex-col gap-1">
            {records.map((r) => {
              const exercise = workout.items.find((i) => i.exerciseId === r.exerciseId)?.exercise;
              return (
                <li key={r.exerciseId} className="flex justify-between items-baseline gap-3">
                  <span className="min-w-0 text-[13px]" style={{ color: "var(--gg-text)" }}>{exercise?.name}</span>
                  <span className="shrink-0 text-[13px] font-bold num-tabular" style={{ color: "var(--gg-text)" }}>{recordText(r, exercise?.equipment === "BODYWEIGHT")}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {workout.workoutNotes && (
        <div
          onClick={() => onOpenNotes()}
          className="mt-3 pt-3 border-t cursor-pointer"
          style={{ borderColor: "var(--gg-border)" }}
          title="Kliknij, aby edytować notatki"
        >
          <span className="text-label font-bold block mb-1" style={{ color: "var(--gg-text-muted)" }}>Notatki</span>
          <p className="text-[13px] m-0 whitespace-pre-wrap leading-relaxed" style={{ color: "var(--gg-text)" }}>{workout.workoutNotes}</p>
        </div>
      )}
    </div>
  );
}
