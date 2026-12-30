import { useState } from "react";
import type { Workout } from "@/types";
import { Button, IconButton, Modal } from "@/components/ui";
import { ThemedIcon } from "@/components/icons/ThemedIcon";
import { fmtTimer } from "@/utils/formatDuration";
import { CustomTimerSheet } from "./CustomTimerSheet";

interface ActiveWorkoutBarProps {
  workout: Workout;
  /** Seconds elapsed since the workout was created. */
  elapsed: number;
  /** Exercises with all planned sets, of all exercises in the workout. */
  progress: { done: number; total: number };
  onBack: () => void;
  onOpenNotes: () => void;
  /** Opens the details (name, gym, date) modal. */
  onOpenDetails: () => void;
  /** Missing for a workout without a plan. */
  onOpenPlanChecklist?: () => void;
  onDelete: () => void;
}

/** Top of a workout in progress (ADR 076): the whole name, under it the time (a tap sets a timer, ADR 127) and the exercises done, the rarer actions under "⋯". */
export function ActiveWorkoutBar({ workout, elapsed, progress, onBack, onOpenNotes, onOpenDetails, onOpenPlanChecklist, onDelete }: ActiveWorkoutBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);
  const run = (action: () => void) => () => {
    setMenuOpen(false);
    action();
  };
  const { done, total } = progress;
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
          <h1 data-testid="workout-title" className="gg-screen-title gg-bar-title text-[18px] font-extrabold font-barlow tracking-tight leading-tight line-clamp-2 break-words m-0" style={{ color: "var(--gg-text)" }}>
            {workout.workoutName || "Trening"}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <button
              type="button"
              data-testid="workout-timer"
              aria-label={`Czas treningu ${fmtTimer(elapsed)}, ustaw timer`}
              aria-haspopup="dialog"
              onClick={() => setTimerOpen(true)}
              className="hit-44 flex items-center gap-1.5 px-2.5 py-0.5 rounded-full cursor-pointer"
              style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border-strong)" }}
            >
              <span className="gg-timer font-barlow font-extrabold text-[20px] leading-[26px] num-tabular" style={{ color: "var(--gg-text)" }}>
                {fmtTimer(elapsed)}
              </span>
              <svg className="gg-icon shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--gg-text-sub)" }} aria-hidden>
                <circle cx="12" cy="14" r="8" />
                <path d="M12 10v4l2.5 1.5M9.5 2h5" />
              </svg>
            </button>
            {total > 0 && (
              <p data-testid="workout-progress" className="text-[13px] m-0 num-tabular" style={{ color: "var(--gg-text-sub)" }}>
                Zrobione: {done} z {total}
              </p>
            )}
          </div>
        </div>
        <IconButton label="Więcej" aria-haspopup="dialog" onClick={() => setMenuOpen(true)} style={{ color: "var(--gg-text-sub)" }}>
          <span aria-hidden="true" style={{ fontSize: 20, lineHeight: 1, fontWeight: 700 }}>⋯</span>
        </IconButton>
      </div>

      <CustomTimerSheet isOpen={timerOpen} onClose={() => setTimerOpen(false)} workoutId={workout.id} />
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
