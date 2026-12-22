import { useEffect, useState } from "react";
import { useData } from "@/contexts/data";
import { Modal } from "@/components/ui";
import type { WorkoutPlan, WorkoutPlanVersion } from "@/types";
import { dayTitle, editSteps, programVersion, programVersionHistory, type ExerciseChange } from "@/utils/planDays";
import { formatDay } from "../planVersion";

const card = { background: "var(--gg-surface2)", border: "1px solid var(--gg-border)" } as const;
const muted = { color: "var(--gg-text-muted)" } as const;

/** "+ name", "− name", "Zmieniona kolejność" lines of one change; nothing for no change. */
function ChangeLines({ change }: { change: ExerciseChange | null }) {
  if (!change) return null;
  return (
    <ul className="list-none m-0 p-0 mt-1.5 flex flex-col gap-0.5 text-[13px]">
      {change.added.map((n) => <li key={`+${n}`} style={{ color: "var(--gg-success)" }}>+ {n}</li>)}
      {change.removed.map((n) => <li key={`-${n}`} style={{ color: "var(--gg-error)" }}>− {n}</li>)}
      {change.reordered && <li style={{ color: "var(--gg-a1)" }}>Zmieniona kolejność</li>}
    </ul>
  );
}

/** Loads the history of every given day in parallel (online only, like the plan history). */
function useHistories(ids: readonly string[]) {
  const { getPlanHistory } = useData();
  const [histories, setHistories] = useState<Record<string, WorkoutPlanVersion[]> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = ids.join();
  useEffect(() => {
    let cancelled = false;
    const list = key.split(",");
    Promise.all(list.map((id) => getPlanHistory(id)))
      .then((all) => !cancelled && setHistories(Object.fromEntries(list.map((id, i) => [id, all[i]!]))))
      .catch((err: unknown) => !cancelled && setError(err instanceof Error ? err.message : "Błąd"));
    return () => {
      cancelled = true;
    };
  }, [key, getPlanHistory]);
  return { histories, error };
}

function Status({ error }: { error: string | null }) {
  return error ? <p className="text-[13px] m-0" style={{ color: "var(--gg-error)" }}>{error}</p> : <p className="text-[13px] m-0" style={muted}>Wczytywanie…</p>;
}

/** "Wersje planu" of a plan with days (ADR 069): every version, newest first, each day's exercises and what changed. */
export function ProgramVersionsModal({ days, onClose }: { days: WorkoutPlan[]; onClose: () => void }) {
  const { histories, error } = useHistories(days.map((d) => d.id));
  const [open, setOpen] = useState<number | null>(null);
  const current = programVersion(days);
  const versions = histories ? programVersionHistory(days.map((d) => ({ id: d.id, title: dayTitle(d) })), histories) : null;

  return (
    <Modal isOpen onClose={onClose} title="Wersje planu" subtitle="Dotknij wersji, by zobaczyć ćwiczenia dni">
      <div className="max-h-[65vh] overflow-y-auto -mx-1 px-1">
        {!versions && <Status error={error} />}
        {versions?.map((v) => (
          <div key={v.version} className="mb-2.5 rounded-[12px]" style={v.version === current ? { ...card, border: "1px solid var(--gg-a1)" } : card}>
            <button
              type="button"
              aria-expanded={open === v.version}
              onClick={() => setOpen(open === v.version ? null : v.version)}
              className="w-full min-h-[44px] p-3.5 border-none bg-transparent cursor-pointer text-left flex items-center justify-between gap-2"
            >
              <span className="font-barlow font-bold text-[16px]" style={{ color: "var(--gg-text)" }}>
                Wersja {v.version}
                {v.version === current && <span className="ml-2 text-label font-bold" style={{ color: "var(--gg-a1)" }}>Bieżąca</span>}
              </span>
              <span aria-hidden style={muted}>{open === v.version ? "▾" : "›"}</span>
            </button>
            {open === v.version && (
              <div className="px-3.5 pb-3.5 flex flex-col gap-3">
                {v.days.map((d) => (
                  <div key={d.id} data-testid={`program-version-${v.version}-day-${d.id}`}>
                    <p className="text-label font-bold m-0 mb-1" style={muted}>{d.title}</p>
                    {d.exercises === null ? (
                      <p className="text-[13px] m-0" style={muted}>Brak tego dnia w tej wersji</p>
                    ) : (
                      <ol className="m-0 pl-5 text-[13px] flex flex-col gap-0.5" style={{ color: "var(--gg-text)" }}>
                        {d.exercises.map((name, i) => <li key={i}>{name}</li>)}
                      </ol>
                    )}
                    <ChangeLines change={d.change} />
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </Modal>
  );
}

/** "Historia dnia" (ADR 069): what changed in a day inside its current version, newest first. */
export function DayHistoryModal({ day, onClose }: { day: WorkoutPlan; onClose: () => void }) {
  const { histories, error } = useHistories([day.id]);
  const edits = histories?.[day.id]?.find((v) => v.isCurrent)?.edits ?? [];
  const steps = histories ? editSteps(edits) : null;

  return (
    <Modal isOpen onClose={onClose} title={`Historia dnia – ${dayTitle(day)} (wersja ${day.currentVersion ?? 1})`}>
      <div className="max-h-[65vh] overflow-y-auto -mx-1 px-1">
        {!steps && <Status error={error} />}
        {steps?.length === 0 && <p className="text-[13px] m-0" style={muted}>Brak zmian w tej wersji</p>}
        {steps?.map((s, i) => (
          <div key={i} className="mb-2.5 rounded-[12px] p-3.5" style={card}>
            <p className="text-[13px] font-bold m-0 num-tabular" style={{ color: "var(--gg-text-sub)" }}>{formatDay(s.at)}</p>
            <ChangeLines change={s} />
          </div>
        ))}
      </div>
    </Modal>
  );
}
