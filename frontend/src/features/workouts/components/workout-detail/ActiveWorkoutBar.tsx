import { useState } from "react";
import type { Workout } from "@/types";
import { Button, IconButton, Modal } from "@/components/ui";
import { ThemedIcon } from "@/components/icons/ThemedIcon";
import { fmtTimer } from "@/utils/formatDuration";

interface ActiveWorkoutBarProps {
  workout: Workout;
  /** Seconds elapsed since the workout was created. */
  elapsed: number;
  /** Exercises with all planned sets, of all exercises in the workout; how full each one's part of the bar is (0–1). */
  progress: { done: number; total: number; parts: number[] };
  onBack: () => void;
  onOpenNotes: () => void;
  /** Opens the details (name, gym, date) modal. */
  onOpenDetails: () => void;
  /** Missing for a workout without a plan. */
  onOpenPlanChecklist?: () => void;
  onDelete: () => void;
}

/** Top of a workout in progress (ADR 076): name, exercises done and the timer in one row, the rarer actions under "⋯". */
export function ActiveWorkoutBar({ workout, elapsed, progress, onBack, onOpenNotes, onOpenDetails, onOpenPlanChecklist, onDelete }: ActiveWorkoutBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const run = (action: () => void) => () => {
    setMenuOpen(false);
    action();
  };
  const { done, total, parts } = progress;
  return (
    <div className="mb-3">
      <div className="flex items-center gap-2.5">
        <IconButton label="Wróć" onClick={onBack} style={{ color: "var(--gg-text-sub)" }}>
          <ThemedIcon id="chevronLeft" size={18}>
            <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </ThemedIcon>
        </IconButton>
        <div className="flex-1 min-w-0">
          <h1 className="gg-screen-title gg-bar-title text-[17px] font-extrabold font-barlow tracking-tight leading-tight truncate m-0" style={{ color: "var(--gg-text)" }}>
            {workout.workoutName || "Trening"}
          </h1>
          {total > 0 && (
            <p data-testid="workout-progress" className="text-[12px] m-0 num-tabular truncate" style={{ color: "var(--gg-text-muted)" }}>
              {done} z {total} {total === 1 ? "ćwiczenia" : "ćwiczeń"} zrobione
            </p>
          )}
        </div>
        <span data-testid="workout-timer" className="gg-timer font-barlow font-extrabold text-[22px] leading-none num-tabular shrink-0" style={{ color: "var(--gg-text)" }}>
          {fmtTimer(elapsed)}
        </span>
        <IconButton label="Więcej" aria-haspopup="dialog" onClick={() => setMenuOpen(true)} style={{ color: "var(--gg-text-sub)" }}>
          <span aria-hidden="true" style={{ fontSize: 20, lineHeight: 1, fontWeight: 700 }}>⋯</span>
        </IconButton>
      </div>
      {total > 0 && (
        <div className="mt-2.5 flex gap-1" aria-hidden="true">
          {parts.map((part, i) => (
            <div key={i} data-testid="workout-progress-part" className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: "var(--gg-surface3)" }}>
              <div className="h-full rounded-full transition-all" style={{ width: `${part * 100}%`, background: "var(--gg-a1)" }} />
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={menuOpen} onClose={() => setMenuOpen(false)} title={workout.workoutName || "Trening"} subtitle={workout.gymName || undefined} maxWidth="sm">
        <div className="flex flex-col gap-2.5">
          {onOpenPlanChecklist && (
            <Button variant="secondary" size="lg" fullWidth onClick={run(onOpenPlanChecklist)}>
              Ćwiczenia z planu
            </Button>
          )}
          <Button variant="secondary" size="lg" fullWidth onClick={run(onOpenNotes)}>
            Notatki
          </Button>
          <Button variant="secondary" size="lg" fullWidth onClick={run(onOpenDetails)}>
            Edytuj szczegóły treningu
          </Button>
          {/* Apart from the everyday actions, so it is not tapped by mistake (#481). */}
          <div className="mt-3 pt-5" style={{ borderTop: "1px solid var(--gg-border)" }}>
            <Button variant="danger" size="lg" fullWidth onClick={run(onDelete)}>
              Usuń trening
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
