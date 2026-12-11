import { memo } from "react";
import { Modal, Button } from "@/components/ui";
import { summaryCheer, type WorkoutSummary } from "@/utils/workoutSummary";
import { fmtDuration } from "./formatters";
import { formatNumber } from "@/utils/numberFormat";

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

/** Shown right after a workout is finished (#154): time, totals, exercises and trained muscle groups. */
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
          <Stat testId="summary-volume" label="Objętość" value={kg(totals.volume)} />
          <Stat testId="summary-sets" label="Serie" value={String(totals.sets)} />
          <Stat testId="summary-reps" label="Powtórzenia" value={String(totals.reps)} />
        </div>

        <section>
          <h4 className="text-label font-bold uppercase tracking-wider m-0 mb-2" style={{ color: "var(--gg-text-muted)" }}>
            Ćwiczenia ({totals.exercises})
          </h4>
          <ul className="list-none m-0 p-0 flex flex-col gap-2">
            {summary.exercises.map((e) => (
              <li key={e.exerciseId} className="rounded-xl p-3" style={{ background: "var(--gg-surface2)" }}>
                <div className="text-[14px] font-semibold" style={{ color: "var(--gg-text)" }}>{e.name}</div>
                <div className="text-[12px]" style={{ color: "var(--gg-text-sub)" }}>
                  {e.sets} serii · {kg(e.volume)}
                  {e.bestWeight !== null && ` · najlepsza ${kg(e.bestWeight)} × ${e.bestReps}`}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {summary.muscleGroups.length > 0 && (
          <section>
            <h4 className="text-label font-bold uppercase tracking-wider m-0 mb-2" style={{ color: "var(--gg-text-muted)" }}>
              Grupy mięśniowe
            </h4>
            <div className="flex flex-wrap gap-2">
              {summary.muscleGroups.map((g) => (
                <span
                  key={g.value}
                  className="px-2.5 py-1 rounded-lg text-[12px] font-semibold"
                  style={{ background: "var(--gg-surface2)", color: "var(--gg-text)" }}
                >
                  {g.label} · {g.sets}
                </span>
              ))}
            </div>
          </section>
        )}

        <Button variant="primary" size="md" fullWidth onClick={onClose}>
          Gotowe
        </Button>
      </div>
    </Modal>
  );
});
