import { useState } from "react";
import { Button, ScreenHeader } from "@/components/ui";
import { StatsProgressChart } from "@/features/stats/components/StatsProgressChart";
import { UndoToast } from "@/features/workouts/components/workout-detail/UndoToast";
import { useUndoableSetDelete } from "@/features/workouts/components/workout-detail/useUndoableSetDelete";
import { weightOn } from "@/utils/bodyWeight";
import { formatNumber } from "@/utils/numberFormat";
import { useBodyWeight } from "../useBodyWeight";
import { BodyWeightDialog } from "./BodyWeightDialog";
import { FirstWeight } from "./FirstWeight";

const dayLabel = (date: string) => `${date.slice(8, 10)}.${date.slice(5, 7)}.${date.slice(0, 4)}`;

/** "Waga" (ADR 038): stale note, chart with a dot on each logged day only, entries newest first. Same as the app's BodyWeightScreen. */
export function BodyWeightScreen({ onBack }: { onBack: () => void }) {
  const { log: stored, today, save } = useBodyWeight();
  const [editing, setEditing] = useState<string | null>(null);
  // The entry disappears at once and is deleted when "Cofnij" goes away (#201, ADR 023).
  const { pending, request, undo } = useUndoableSetDelete((date) => save({ date, kg: null }));
  /** A weight typed for the day whose delete still waits replaces it: the late delete would take the new one. */
  const saveDay = (date: string, kg: number) => {
    if (pending?.itemId === date) undo();
    save({ date, kg });
  };
  const log = stored.filter((e) => e.date !== pending?.itemId);
  const latest = weightOn(log, today);
  const editingKg = editing === null ? null : (log.find((e) => e.date === editing)?.kg ?? latest?.kg ?? null);
  const addButton = (
    <Button fullWidth onClick={() => setEditing(today)}>
      Dodaj dzisiejszą wagę
    </Button>
  );

  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      <ScreenHeader title="Waga" onBack={onBack} />
      {log.length === 0 ? (
        <FirstWeight onSave={(kg) => saveDay(today, kg)} />
      ) : (
        <div className="flex flex-col gap-4">
          {latest?.stale && (
            <div data-testid="body-weight-stale" className="rounded-2xl p-4 flex flex-col gap-3" style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border-med)" }}>
              <p className="m-0 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>
                Ostatni wpis {latest.gapDays} dni temu. Wyniki liczone z wagi mogą być niedokładne.
              </p>
              {addButton}
            </div>
          )}
          <StatsProgressChart
            label="Waga ciała"
            ySuffix=" kg"
            points={log.map((e) => ({ workoutId: e.date, workoutDate: `${e.date}T12:00:00`, value: e.kg }))}
          />
          {!latest?.stale && addButton}
          <ul className="flex flex-col gap-2 m-0 p-0 list-none">
            {[...log].reverse().map((e) => (
              <li key={e.date} className="gg-card gg-look-card flex items-center gap-2 pl-4 pr-1 py-1">
                <button
                  type="button"
                  onClick={() => setEditing(e.date)}
                  className="flex-1 min-h-11 text-left bg-transparent border-none p-0 cursor-pointer text-[14px] num-tabular"
                  style={{ color: "var(--gg-text)" }}
                >
                  {dayLabel(e.date)}: {formatNumber(e.kg, 1)} kg
                </button>
                <button
                  type="button"
                  aria-label={`Usuń wpis ${dayLabel(e.date)}`}
                  onClick={() => request(e.date, null)}
                  className="hit-44 w-10 h-10 flex items-center justify-center bg-transparent border-none cursor-pointer"
                  style={{ color: "var(--gg-text-muted)" }}
                >
                  <svg className="gg-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {editing !== null && (
        <BodyWeightDialog
          initialKg={editingKg}
          onClose={() => setEditing(null)}
          onSave={(kg) => {
            setEditing(null);
            saveDay(editing, kg);
          }}
        />
      )}
      {pending && <UndoToast message="Usunięto wpis wagi" onUndo={undo} />}
    </div>
  );
}
