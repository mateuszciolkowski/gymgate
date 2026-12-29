import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Workout } from "@/types";
import { Button, EmptyState, ScreenHeader } from "@/components/ui";
import { MusclesCard } from "@/features/stats/components/MusclesCard";
import { WeeklyChartsCard } from "@/features/stats/components/WeeklyChartsCard";
import { useBackLayer } from "@/hooks/useBackLayer";
import { useViewScroll } from "@/hooks/useViewScroll";
import { fmtDuration } from "@/utils/formatDuration";
import { workoutsWord } from "@/utils/plural";
import { foldSets } from "@/utils/sessionTimeline";
import { weeklyHistory } from "@/utils/weeklyStreak";
import { ClientExercise } from "./ClientExercise";
import { recordText, trainedExercises } from "./trainedExercises";
import { coachApi, type CoachClient } from "./coachApi";
import { message } from "./coachText";
import { useStatsUnit } from "@/utils/weightUnitStore";

const WEEKS = 8;
const PAGE = 10;
const longDate = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" });
const muted = { color: "var(--gg-text-muted)" } as const;
const text = { color: "var(--gg-text)" } as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      <h3 className="gg-section-label m-0 mb-2.5 text-[13px] font-bold" style={text}>{title}</h3>
      {children}
    </section>
  );
}

interface Props {
  client: Pick<CoachClient, "userId" | "firstName" | "lastName">;
  tabs: ReactNode;
  onBack: () => void;
  /** Where the workouts come from; the admin panel has its own (ADR 107). */
  load?: (userId: string) => Promise<Workout[]>;
}

/** One trainee's workouts, read only: weeks, muscles, exercises with records, history (ADR 074, stage 2). */
export function ClientProgress({ client, tabs, onBack, load: fetchWorkouts = coachApi.clientWorkouts }: Props) {
  const clientId = client.userId;
  const [workouts, setWorkouts] = useState<Workout[] | null>(null);
  const [error, setError] = useState("");
  const unit = useStatsUnit();
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [allExercises, setAllExercises] = useState(false);

  const load = useCallback(
    () =>
      fetchWorkouts(clientId).then(
        (fresh) => {
          setWorkouts(fresh);
          setError("");
        },
        (e) => setError(message(e)),
      ),
    [clientId, fetchWorkouts],
  );
  useEffect(() => {
    void load();
  }, [load]);

  // An exercise opens at the top; going back returns to the same place on the list.
  useBackLayer(exerciseId !== null, () => setExerciseId(null), "inner");
  useViewScroll(exerciseId ?? "progress", exerciseId ? 1 : 0);

  const weeks = useMemo(() => weeklyHistory(workouts ?? [], new Date()).slice(0, WEEKS), [workouts]);
  const exercises = useMemo(() => trainedExercises(workouts ?? []), [workouts]);
  const most = Math.max(1, ...weeks.map((w) => w.count));
  const open = exercises.find((e) => e.id === exerciseId);

  return (
    <>
    {workouts && open && <ClientExercise exercise={open} workouts={workouts} onBack={() => setExerciseId(null)} />}
    {/* Hidden, not removed: opened workouts and the body map stay as they were for the way back. */}
    <div hidden={!!open}>
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      <ScreenHeader title={`${client.firstName} ${client.lastName}`} onBack={onBack} />
      {tabs}
      {!workouts && !error && <p className="text-[14px]" style={muted}>Wczytywanie…</p>}
      {!workouts && error && (
        <>
          <div role="alert"><EmptyState title={error} /></div>
          <Button variant="secondary" fullWidth onClick={() => { setError(""); void load(); }}>Spróbuj ponownie</Button>
        </>
      )}
      {workouts?.length === 0 && <EmptyState title="Ta osoba nie ma jeszcze treningów" description="Zobaczysz tu każdy zakończony trening." />}
      {workouts && workouts.length > 0 && (
        <>
          <Section title="Treningi w tygodniu">
            <ul data-testid="client-weeks" className="gg-card gg-look-card list-none m-0 p-4 flex flex-col gap-2">
              {weeks.map((w, i) => (
                <li key={w.label} data-count={w.count} className="flex items-center gap-2 text-[12px]">
                  <span className="w-28 shrink-0 truncate" style={text}>{i === 0 ? "Ten tydzień" : w.label}</span>
                  <div className="flex-1 h-2 rounded-full" style={{ background: "var(--gg-surface2)" }} aria-hidden="true">
                    <div className="h-full rounded-full" style={{ width: `${(w.count / most) * 100}%`, background: "var(--gg-a2)" }} />
                  </div>
                  <span className="w-8 text-right font-bold num-tabular" style={text}>{w.count}<span className="sr-only"> {workoutsWord(w.count)}</span></span>
                </li>
              ))}
            </ul>
          </Section>

          <WeeklyChartsCard workouts={workouts} />
          <MusclesCard workouts={workouts} />

          <Section title="Ćwiczenia i rekordy">
            <div className="flex flex-col gap-2.5">
              {(allExercises ? exercises : exercises.slice(0, PAGE)).map((e) => (
                <button key={e.id} type="button" onClick={() => setExerciseId(e.id)} className="gg-card gg-look-card w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer">
                  <span className="min-w-0 text-[14px] font-semibold line-clamp-2" style={text}>{e.name}</span>
                  <span className="shrink-0 text-[14px] font-bold num-tabular" style={{ color: "var(--gg-a2)" }}>{recordText(workouts, e, unit)}</span>
                </button>
              ))}
              {!allExercises && exercises.length > PAGE && (
                <Button variant="ghost" fullWidth onClick={() => setAllExercises(true)}>Pokaż wszystkie ({exercises.length})</Button>
              )}
            </div>
          </Section>

          <Section title="Historia">
            <div className="flex flex-col gap-2.5">
              {workouts.slice(0, shown).map((w) => (
                <details key={w.id} className="gg-card gg-look-card p-4">
                  <summary className="cursor-pointer text-[13px]" style={muted}>
                    <span className="text-[15px] font-bold" style={text}>{w.workoutName || "Trening"}</span>
                    <span className="block mt-0.5">{[longDate(w.workoutDate), w.durationSeconds && fmtDuration(w.durationSeconds), w.outsideGoal && "poza celem"].filter(Boolean).join(" · ")}</span>
                  </summary>
                  <ul className="list-none m-0 mt-3 p-0 flex flex-col gap-2.5">
                    {w.items.map((item) => (
                      <li key={item.id} className="text-[13px]">
                        <span className="block" style={{ color: "var(--gg-text-sub)" }}>{item.exercise.name}</span>
                        <span className="block font-bold num-tabular" style={text}>
                          {foldSets(item.sets.map((s) => ({ weight: Number(s.weight), reps: s.repetitions })), unit) || "bez serii"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
              {workouts.length > shown && (
                <Button variant="ghost" fullWidth onClick={() => setShown((n) => n + PAGE)}>Pokaż więcej ({workouts.length - shown})</Button>
              )}
            </div>
          </Section>
        </>
      )}
    </div>
    </div>
    </>
  );
}
