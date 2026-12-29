import { memo, useState } from "react";
import { Modal, Button } from "@/components/ui";
import { LiftedToggle } from "@/components/lifted/LiftedToggle";
import { MuscleMapToggle } from "@/components/muscles/MuscleMap";
import { planResultText, summaryCheer, type WorkoutSummary } from "@/utils/workoutSummary";
import { fmtDuration } from "@/utils/formatDuration";
import { formatNumber } from "@/utils/numberFormat";
import { setsWord } from "@/utils/plural";
import { shareCard, type ShareWorkout } from "@/utils/shareCard";
import { shareWorkout } from "@/utils/shareWorkout";
import { showToast } from "@/utils/toast";

interface WorkoutSummaryModalProps {
  summary: WorkoutSummary | null;
  workout: ShareWorkout;
  /** "Gotowe", the close button, Escape and a backdrop click all end here. */
  onClose: () => void;
  /** "Wróć do treningu": the workout is in progress again (ADR 089). */
  onReopen: () => void;
  reopening?: boolean;
  outsideGoal?: boolean;
  /** Changes whether the workout counts towards the weekly goal (ADR 125), saved at once. */
  onOutsideGoal?: (outsideGoal: boolean) => void;
}

const kg = (n: number) => `${formatNumber(n)} kg`;

function Stat({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div className="rounded-xl p-3" style={{ background: "var(--gg-surface2)" }} data-testid={testId}>
      <div className="text-label font-bold" style={{ color: "var(--gg-text-muted)" }}>
        {label}
      </div>
      <div className="font-barlow font-extrabold text-[22px] leading-tight num-tabular" style={{ color: "var(--gg-text)" }}>
        {value}
      </div>
    </div>
  );
}

/** Shown right after a workout is finished (#154): praise (#225), time, reps and the exercises with their sets and best set. */
export const WorkoutSummaryModal = memo(function WorkoutSummaryModal({ summary, workout, onClose, onReopen, reopening = false, outsideGoal = false, onOutsideGoal }: WorkoutSummaryModalProps) {
  const [sharing, setSharing] = useState(false);
  if (!summary) return null;
  const { totals } = summary;
  const cheer = summaryCheer(totals, summary.plan);
  const share = async () => {
    setSharing(true);
    try {
      await shareWorkout(shareCard(workout, summary), workout.date);
    } catch {
      showToast("Nie udało się udostępnić treningu");
    }
    setSharing(false);
  };
  return (
    <Modal isOpen onClose={onClose} title="Trening zakończony" subtitle="Podsumowanie" maxWidth="md">
      <div className="flex flex-col gap-4 max-h-[70vh] overflow-y-auto" data-testid="workout-summary">
        {cheer && (
          <p
            className="font-barlow font-black text-[26px] leading-tight m-0"
            style={{ color: "var(--gg-a1)" }}
            data-testid="summary-cheer"
          >
            {cheer}
          </p>
        )}
        {summary.plan && (
          <p className="text-[15px] font-semibold m-0 -mt-3 num-tabular" style={{ color: "var(--gg-text-sub)" }} data-testid="summary-plan">
            {planResultText(summary.plan)}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Stat testId="summary-duration" label="Czas" value={fmtDuration(summary.durationSeconds)} />
          <Stat testId="summary-reps" label="Powtórzenia" value={String(totals.reps)} />
        </div>

        {onOutsideGoal && (
          <p className="flex items-center gap-1 text-[13px] m-0 -my-2" style={{ color: "var(--gg-text-muted)" }} data-testid="summary-goal">
            {outsideGoal ? "Ten trening jest poza celem tygodnia." : "Liczy się do celu tygodnia."}
            <button
              type="button"
              onClick={() => onOutsideGoal(!outsideGoal)}
              className="gg-link min-h-11 px-2 text-[13px] font-semibold cursor-pointer border-none bg-transparent"
              style={{ color: "var(--gg-a2)" }}
            >
              {outsideGoal ? "Licz" : "Nie licz"}
            </button>
          </p>
        )}

        <LiftedToggle kg={summary.lifted} />

        <MuscleMapToggle load={summary.muscles} />

        <section>
          <h4 className="text-label font-bold m-0 mb-2" style={{ color: "var(--gg-text-muted)" }}>
            Ćwiczenia ({totals.exercises})
          </h4>
          <ul className="list-none m-0 p-0 flex flex-col gap-2">
            {summary.exercises.map((e) => {
              const cmp = summary.comparisons?.[e.exerciseId];
              return (
              <li key={e.exerciseId} className="rounded-xl p-3" style={{ background: "var(--gg-surface2)" }}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-semibold" style={{ color: "var(--gg-text)" }}>{e.name}</span>
                  {cmp?.record && (
                    <span
                      data-testid={`summary-record-${e.exerciseId}`}
                      className="text-label font-bold rounded-md px-1.5 py-0.5"
                      style={{ color: "var(--gg-medal)", background: "var(--gg-medal-bg)" }}
                    >
                      Rekord
                    </span>
                  )}
                </div>
                <div className="text-[12px]" style={{ color: "var(--gg-text-sub)" }}>
                  {e.sets} {setsWord(e.sets)}
                  {e.bestWeight !== null && ` · najlepsza ${kg(e.bestWeight)} × ${e.bestReps}`}
                </div>
              </li>
              );
            })}
          </ul>
        </section>

        <div className="flex flex-col gap-2.5">
          <Button variant="primary" size="md" fullWidth disabled={reopening} onClick={onClose}>
            Gotowe
          </Button>
          {totals.sets > 0 && (
            <Button variant="secondary" size="md" fullWidth disabled={sharing} onClick={() => void share()}>
              Udostępnij
            </Button>
          )}
          <Button variant="secondary" size="md" fullWidth loading={reopening} loadingText="Wznawianie…" onClick={onReopen}>
            Wróć do treningu
          </Button>
        </div>
      </div>
    </Modal>
  );
});
