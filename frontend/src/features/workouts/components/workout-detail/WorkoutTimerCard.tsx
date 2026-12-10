import type { Workout } from "@/types";
import { fmtTimer } from "./formatters";

interface WorkoutTimerCardProps {
  workout: Workout;
  /** Seconds elapsed since the workout was created. */
  elapsed: number;
  planProgress: { done: number; total: number } | null;
  onOpenNotes: () => void;
  onOpenPlanChecklist: () => void;
}

/** Active (DRAFT) workout header: timer, gym, notes button, plan progress and the notes card. */
export function WorkoutTimerCard({
  workout,
  elapsed,
  planProgress,
  onOpenNotes,
  onOpenPlanChecklist,
}: WorkoutTimerCardProps) {
  return (
    <>
      {/* Active workout timer card */}
      <div
        className="mb-4 rounded-2xl p-5 transition-all"
        style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border)", boxShadow: "var(--gg-shadow)" }}
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--gg-text-muted)" }}>
              Czas trwania
            </div>
            <div
              className="font-barlow font-black text-[44px] leading-none num-tabular tracking-tight"
              style={{ color: "var(--gg-text)" }}
            >
              {fmtTimer(elapsed)}
            </div>
            <div className="flex items-center gap-2 mt-2 text-[12px]" style={{ color: "var(--gg-text-sub)" }}>
              {workout.gymName && (
                <span className="font-semibold px-2 py-0.5 rounded-lg" style={{ background: "var(--gg-surface2)" }}>
                  {workout.gymName}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 shrink-0">
            <button
              onClick={() => onOpenNotes()}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12px] font-bold cursor-pointer border-none transition-colors"
              style={{ background: "var(--gg-surface2)", color: "var(--gg-text-sub)" }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/>
                <rect x="9" y="3" width="6" height="4" rx="1"/>
                <path d="M9 12h6M9 16h4"/>
              </svg>
              <span>Notatki</span>
            </button>

            {planProgress && (
              <button
                type="button"
                onClick={() => onOpenPlanChecklist()}
                aria-label={`Plan ${planProgress.done} z ${planProgress.total}, pokaż ćwiczenia planu`}
                className="flex items-center justify-center px-3 py-1.5 rounded-xl text-[11px] font-bold num-tabular cursor-pointer"
                style={{ background: "var(--gg-active-bg)", border: "1px solid var(--gg-active-border)", color: "var(--gg-active-border)" }}
              >
                Plan {planProgress.done}/{planProgress.total}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Workout notes display in active workout */}
      {workout.workoutNotes && (
        <div
          onClick={() => onOpenNotes()}
          className="mb-3 rounded-xl p-3.5 cursor-pointer transition-colors"
          style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border)" }}
          title="Kliknij, aby edytować notatki do sesji"
        >
          <span className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--gg-text-muted)" }}>
            Notatki do treningu
          </span>
          <p className="text-[13px] m-0 font-medium whitespace-pre-wrap leading-relaxed" style={{ color: "var(--gg-text)" }}>
            {workout.workoutNotes}
          </p>
        </div>
      )}
    </>
  );
}
