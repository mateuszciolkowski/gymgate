import { memo } from "react";
import { Modal, Button } from "@/components/ui";
import { MuscleMap } from "@/components/muscles/MuscleMap";
import { summaryCheer, type WorkoutSummary } from "@/utils/workoutSummary";
import { fmtDuration } from "./formatters";
import { formatNumber } from "@/utils/numberFormat";
import { setsWord } from "@/utils/plural";

interface WorkoutSummaryModalProps {
  summary: WorkoutSummary | null;
  /** "Gotowe", the close button, Escape and a backdrop click all end here. */
  onClose: () => void;
}

const kg = (n: number) => `${formatNumber(n)} kg`;

function Stat({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div className="rounded-xl p-3" style={{ background: "var(--gg-surface2)" }} data-testid={testId}>
      <div className="text-label font-bold uppercase tracking-wider" style={{ color: "var(--gg-text-muted)" }}>
        {label}
      </div>
      <div className="font-barlow font-extrabold text-[22px] leading-tight num-tabular" style={{ color: "var(--gg-text)" }}>
        {value}
      </div>
    </div>
  );
}

/** Shown right after a workout is finished (#154): praise (#225), time, reps and the exercises with their sets and volume. */
export const WorkoutSummaryModal = memo(function WorkoutSummaryModal({ summary, onClose }: WorkoutSummaryModalProps) {
  if (!summary) return null;
  const { totals } = summary;
  const cheer = summaryCheer(totals);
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
        <div className="grid grid-cols-2 gap-2">
          <Stat testId="summary-duration" label="Czas" value={fmtDuration(summary.durationSeconds)} />
          <Stat testId="summary-reps" label="Powtórzenia" value={String(totals.reps)} />
        </div>

        {summary.muscles.groups.length > 0 && (
          <section>
            <h4 className="text-label font-bold uppercase tracking-wider m-0 mb-2" style={{ color: "var(--gg-text-muted)" }}>
              Partie mięśni
            </h4>
            <div className="rounded-xl p-3" style={{ background: "var(--gg-surface2)" }}>
              <MuscleMap load={summary.muscles} />
            </div>
          </section>
        )}

        <section>
          <h4 className="text-label font-bold uppercase tracking-wider m-0 mb-2" style={{ color: "var(--gg-text-muted)" }}>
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
                      className="text-label font-bold uppercase tracking-wider rounded-md px-1.5 py-0.5"
                      style={{ color: "var(--gg-a1)", background: "var(--gg-surface3)" }}
                    >
                      Rekord
                    </span>
                  )}
                </div>
                <div className="text-[12px]" style={{ color: "var(--gg-text-sub)" }}>
                  {e.sets} {setsWord(e.sets)} · {kg(e.volume)}
                  {e.bestWeight !== null && ` · najlepsza ${kg(e.bestWeight)} × ${e.bestReps}`}
                </div>
                {cmp?.change != null && (
                  <div
                    data-testid={`summary-change-${e.exerciseId}`}
                    className="text-[12px]"
                    style={{ color: cmp.change > 0 ? "var(--gg-a1)" : "var(--gg-text-muted)" }}
                  >
                    {`${cmp.change > 0 ? "+" : ""}${cmp.change}% objętości vs ostatnio`}
                  </div>
                )}
              </li>
              );
            })}
          </ul>
        </section>


        <Button variant="primary" size="md" fullWidth onClick={onClose}>
          Gotowe
        </Button>
      </div>
    </Modal>
  );
});
