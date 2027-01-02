import { Button } from "@/components/ui";
import type { Workout } from "@/types";
import { recordText, type WorkoutRecord } from "@/utils/workoutSummary";
import { fmtDuration } from "@/utils/formatDuration";
import { fmtDate } from "./formatters";

interface WorkoutSummaryCardProps {
  workout: Workout;
  records: readonly WorkoutRecord[];
  isEditMode: boolean;
  onStartEdit: () => void;
  onOpenNotes: () => void;
  onOpenDetails: () => void;
}

function EditRow({ label, value, onClick }: { label: string; value: string | null; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="w-full min-h-12 py-2 flex items-center justify-between gap-3 text-left bg-transparent border-0 border-b border-solid last:border-b-0 cursor-pointer" style={{ borderColor: "var(--gg-border)" }}>
      <span className="shrink-0 text-[13px]" style={{ color: "var(--gg-text-muted)" }}>{label}</span>
      <span className="min-w-0 flex items-center gap-2">
        <span className="min-w-0 text-[14px] font-semibold text-right line-clamp-2" style={{ color: value ? "var(--gg-text)" : "var(--gg-a2)" }}>{value ?? "Dodaj"}</span>
        <svg className="gg-icon shrink-0" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gg-text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6" /></svg>
      </span>
    </button>
  );
}

/** Completed workout header: duration, gym, records (#501) and notes; in the edit mode every detail is a row to tap (#721). */
export function WorkoutSummaryCard({ workout, records, isEditMode, onStartEdit, onOpenNotes, onOpenDetails }: WorkoutSummaryCardProps) {
  if (isEditMode) {
    return (
      <div data-testid="workout-edit-rows" className="mb-4 rounded-2xl px-4 sm:px-5 py-1" style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border)", boxShadow: "var(--gg-shadow)" }}>
        <EditRow label="Nazwa" value={workout.workoutName || null} onClick={onOpenDetails} />
        <EditRow label="Data" value={fmtDate(workout.workoutDate)} onClick={onOpenDetails} />
        <EditRow label="Czas treningu" value={workout.durationSeconds ? fmtDuration(workout.durationSeconds) : null} onClick={onOpenDetails} />
        <EditRow label="Siłownia" value={workout.gymName || null} onClick={onOpenDetails} />
        <EditRow label="Notatki" value={workout.workoutNotes || null} onClick={onOpenNotes} />
      </div>
    );
  }
  return (
    <div
      className="mb-4 rounded-2xl p-4 sm:p-5"
      style={{
        background: "var(--gg-surface)",
        border: "1px solid var(--gg-border)",
        boxShadow: "var(--gg-shadow)",
      }}
    >
      <div className="flex justify-between items-center num-tabular">
        <span className="text-[13px]" style={{ color: "var(--gg-text-muted)" }}>Czas treningu</span>
        <span className="text-[14px] font-bold" style={{ color: "var(--gg-a2)" }}>{workout.durationSeconds ? fmtDuration(workout.durationSeconds) : "Brak danych"}</span>
      </div>
        <div className="flex justify-between items-center gap-3 mt-2">
          <span className="text-[13px]" style={{ color: "var(--gg-text-muted)" }}>Siłownia</span>
          <span className="text-[13px] font-semibold" style={{ color: workout.gymName ? "var(--gg-text)" : "var(--gg-text-muted)" }}>{workout.gymName || "Nie podano"}</span>
        </div>
      <Button variant="secondary" fullWidth className="mt-3" onClick={onStartEdit}>Edytuj trening</Button>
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
          title="Edytuj notatki"
        >
          <span className="text-label font-bold block mb-1" style={{ color: "var(--gg-text-muted)" }}>Notatki</span>
          <p className="text-[13px] m-0 whitespace-pre-wrap leading-relaxed" style={{ color: "var(--gg-text)" }}>{workout.workoutNotes}</p>
        </div>
      )}
    </div>
  );
}
