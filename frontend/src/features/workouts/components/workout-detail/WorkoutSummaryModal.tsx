import { memo, useState, type CSSProperties } from "react";
import { Modal, Button } from "@/components/ui";
import { LiftedRow } from "@/components/lifted/LiftedRow";
import { MuscleMapToggle } from "@/components/muscles/MuscleMap";
import { planResultText, summaryCheer, type WorkoutSummary } from "@/utils/workoutSummary";
import { fmtDuration } from "@/utils/formatDuration";
import { formatNumber } from "@/utils/numberFormat";
import { timeText } from "@/utils/timedSets";
import { setsWord } from "@/utils/plural";
import { shareCard, type ShareWorkout } from "@/utils/shareCard";
import { shareWorkout } from "@/utils/shareWorkout";
import { shine } from "@/utils/motion";
import { showToast } from "@/utils/toast";

interface WorkoutSummaryModalProps {
  summary: WorkoutSummary | null;
  workout: ShareWorkout;
  /** "Gotowe", the close button, Escape and a backdrop click all end here. */
  onClose: () => void;
  /** "Wróć do treningu": the workout is in progress again (ADR 089). */
  onReopen: () => void;
  reopening?: boolean;
}

/** When it comes in, and its place in the queue (ADR 138). */
const after = (ms: number, i = 0) => ({ "--gg-wait": `${ms}ms`, "--i": i }) as CSSProperties;
const gleam = (el: HTMLElement | null): void => void shine(el, 620);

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
export const WorkoutSummaryModal = memo(function WorkoutSummaryModal({ summary, workout, onClose, onReopen, reopening = false }: WorkoutSummaryModalProps) {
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
      {/* Only this part scrolls: "Gotowe" is always in view (ADR 151). */}
      <div className="flex flex-col gap-4 max-h-[max(160px,calc(100dvh-340px))] overflow-y-auto gg-scroll" data-testid="workout-summary">
        {cheer && (
          <p
            className="gg-pop font-barlow font-black text-[26px] leading-tight m-0 origin-left"
            style={{ color: "var(--gg-a1)", ...after(110) }}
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
        <div className="gg-rise grid grid-cols-2 gap-2" style={after(170)}>
          <Stat testId="summary-duration" label="Czas" value={fmtDuration(summary.durationSeconds)} />
          <Stat testId="summary-reps" label="Powtórzenia" value={String(totals.reps)} />
        </div>

        <LiftedRow kg={summary.lifted} />

        <MuscleMapToggle load={summary.muscles} />

        <section>
          <h4 className="text-label font-bold m-0 mb-2" style={{ color: "var(--gg-text-muted)" }}>
            Ćwiczenia ({totals.exercises})
          </h4>
          <ul className="list-none m-0 p-0 flex flex-col gap-2">
            {summary.exercises.map((e, i) => {
              const cmp = summary.comparisons?.[e.exerciseId];
              return (
              <li key={e.exerciseId} className="gg-rise rounded-xl p-3" style={{ background: "var(--gg-surface2)", ...after(225, i) }}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-semibold" style={{ color: "var(--gg-text)" }}>{e.name}</span>
                  {cmp?.record && (
                    <span
                      data-testid={`summary-record-${e.exerciseId}`}
                      ref={gleam}
                      className="gg-medal gg-pop text-label font-bold rounded-md px-1.5 py-0.5"
                      style={after(400)}
                    >
                      Rekord
                    </span>
                  )}
                </div>
                <div className="text-[12px]" style={{ color: "var(--gg-text-sub)" }}>
                  {e.sets} {setsWord(e.sets)}
                  {e.bestSeconds !== undefined
                    ? ` · najdłuższa ${timeText({ seconds: e.bestSeconds, weight: e.bestWeight ?? 0 })}`
                    : e.bestWeight !== null && ` · najlepsza ${kg(e.bestWeight)} × ${e.bestReps}`}
                </div>
              </li>
              );
            })}
          </ul>
        </section>
      </div>
      <div className="flex flex-col gap-2.5 pt-4">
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
    </Modal>
  );
});
