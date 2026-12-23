import { memo, useMemo } from "react";
import { useKeptState } from "@/hooks/useKeptState";
import { EmptyState } from "@/components/ui";
import { useData } from "@/contexts/data";
import type { Workout } from "@/types";
import { RowChevron } from "@/components/icons";
import { ThemedIcon } from "@/components/icons/ThemedIcon";
import { formatDuration } from "@/utils/formatDuration";
import { exercisesWord, setsWord, workoutsWord } from "@/utils/plural";
import { EMPTY_HISTORY_FILTER, filterHistory, historyMonths, historyOptions } from "@/utils/historyFilter";
import { HistoryFilters } from "./HistoryFilters";

interface TrainingsScreenProps {
  onSelectWorkout: (workoutId: string) => void;
}

const WorkoutRow = memo(function WorkoutRow({
  workout,
  day,
  weekday,
  divided,
  onSelect,
}: {
  workout: Workout;
  day: number;
  weekday: string;
  divided: boolean;
  onSelect: (id: string) => void;
}) {
  const exercisesCount = workout.items.length;
  const setsCount = workout.items.reduce((s, i) => s + i.sets.length, 0);
  const duration = formatDuration(workout.durationSeconds);

  return (
    <button
      type="button"
      onClick={() => onSelect(workout.id)}
      className="gg-row w-full py-2.5 pl-2 pr-3 flex items-center gap-3 text-left bg-transparent border-none cursor-pointer"
      style={{ minHeight: 62, borderTop: divided ? "1px solid var(--gg-border)" : undefined }}
    >
      <span className="w-11 shrink-0 flex flex-col items-center num-tabular">
        <span className="font-barlow font-bold text-[18px] leading-[22px]" style={{ color: "var(--gg-text)" }}>{day}</span>{" "}
        <span className="text-[12px] leading-4" style={{ color: "var(--gg-text-muted)" }}>{weekday}</span>
      </span>
      <span className="flex-1 min-w-0">
        <span className="block font-barlow font-bold text-[15px] truncate" style={{ color: "var(--gg-text)" }}>
          {workout.workoutName || "Trening"}
        </span>
        <span className="block text-[13px] truncate num-tabular" style={{ color: "var(--gg-text-muted)" }}>
          {exercisesCount} {exercisesWord(exercisesCount)} · {setsCount} {setsWord(setsCount)}
        </span>
        {/* A line of its own: at the end of the counts a gym's name was cut off (ADR 084). */}
        {workout.gymName && (
          <span data-testid="workout-gym" className="flex items-center gap-1 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>
            <svg className="gg-icon shrink-0" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            <span className="sr-only">Siłownia: </span>
            <span className="truncate">{workout.gymName}</span>
          </span>
        )}
      </span>
      {duration && (
        <span className="shrink-0 text-[13px] font-medium num-tabular" style={{ color: "var(--gg-text-sub)" }}>{duration}</span>
      )}
      <RowChevron />
    </button>
  );
});

/** The workout in progress: a card that goes back to it; `compact` is the single line above the history (ADR 078). */
export function DraftWorkoutCard({ workout, onClick, compact = false }: { workout: Workout; onClick: () => void; compact?: boolean }) {
  const loggedSets = workout.items.reduce((s, i) => s + i.sets.length, 0);
  return (
    <button
      onClick={onClick}
      className={`gg-card gg-card-active gg-look-active w-full text-left cursor-pointer transition-all duration-150 active:scale-[0.99] rounded-2xl flex items-center justify-between ${compact ? "py-1.5 pl-4 pr-2.5" : "p-4"}`}
      style={compact ? { minHeight: 52 } : undefined}
    >
      {compact ? (
        <div className="flex-1 min-w-0 pr-3 flex items-center gap-2.5">
          <span className="w-2 h-2 shrink-0 rounded-full bg-amber-400 animate-pulse" />
          <span className="font-barlow font-bold text-[15px] truncate" style={{ color: "var(--gg-text)" }}>
            {workout.workoutName || "Aktywny trening"}
          </span>
          <span className="shrink-0 text-[13px] num-tabular" style={{ color: "var(--gg-text-sub)" }}>
            w toku
            {/* A narrow phone keeps the room for the name. */}
            <span className="max-[389px]:hidden">, {loggedSets} {setsWord(loggedSets)}</span>
          </span>
        </div>
      ) : (
        <div className="flex-1 min-w-0 pr-3">
          <div
            className="font-barlow font-bold text-[16px] truncate mb-1"
            style={{ color: "var(--gg-text)" }}
          >
            {workout.workoutName || "Aktywny trening"}
          </div>
          <div className="text-[12px] font-medium num-tabular" style={{ color: "var(--gg-text-sub)" }}>
            {workout.items.length} {exercisesWord(workout.items.length)} ·{" "}
            {loggedSets} {setsWord(loggedSets)}
          </div>
        </div>
      )}

      <div
        className="gg-btn-secondary px-3 py-1.5 rounded-xl font-bold text-[12px] flex items-center gap-1.5 shrink-0 shadow-sm"
        style={{
          background: "var(--gg-active-border)",
          color: "var(--gg-on-active)",
        }}
      >
        <span>Wróć</span>
        <ThemedIcon id="chevronRight" size={12}>
          <svg className="gg-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 18 15 12 9 6"/>
          </svg>
        </ThemedIcon>
      </div>
    </button>
  );
}

export const TrainingsScreen = memo(function TrainingsScreen({
  onSelectWorkout,
}: TrainingsScreenProps) {
  const { workouts, plans, isLoading: loading } = useData();
  const [dateSort, setDateSort] = useKeptState<"desc" | "asc">("history.sort", "desc");
  const [filter, setFilter] = useKeptState("history.filter", EMPTY_HISTORY_FILTER);
  const options = useMemo(() => historyOptions(workouts, Object.fromEntries(plans.map((p) => [p.id, p.name]))), [workouts, plans]);

  const sortFn = (a: Workout, b: Workout) => {
    const diff = new Date(b.workoutDate).getTime() - new Date(a.workoutDate).getTime();
    return dateSort === "desc" ? diff : -diff;
  };

  const draftWorkouts = useMemo(
    () => workouts.filter((w) => w.status === "DRAFT").sort(sortFn),
    [workouts, dateSort],
  );
  const allCompleted = useMemo(() => workouts.filter((w) => w.status === "COMPLETED").length, [workouts]);
  const completedWorkouts = useMemo(
    () => filterHistory(workouts, filter, new Date()).sort(sortFn),
    [workouts, dateSort, filter],
  );
  const months = useMemo(() => historyMonths(completedWorkouts), [completedWorkouts]);

  if (loading) {
    return (
      <div className="px-5 pt-6 screen-enter">
        <div className="flex items-center justify-center py-24">
          <div className="flex flex-col items-center gap-3">
            <div
              className="w-9 h-9 rounded-full border-2 border-t-transparent animate-spin"
              style={{ borderColor: "var(--gg-a1)", borderTopColor: "transparent" }}
            />
            <p className="text-[13px] font-medium" style={{ color: "var(--gg-text-muted)" }}>Ładowanie sesji...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      {/* No visible title: the "Treningi | Statystyki" switch above names the screen (owner, 20.12.2026). */}
      <h1 className="sr-only">Historia</h1>

      {draftWorkouts.length > 0 && (
        <div className="mb-4 flex flex-col gap-2.5">
          {draftWorkouts.map((workout) => (
            <DraftWorkoutCard key={workout.id} compact workout={workout} onClick={() => onSelectWorkout(workout.id)} />
          ))}
        </div>
      )}

      {/* Completed workouts history */}
      <div>
        {allCompleted > 0 && (
          <HistoryFilters filter={filter} onChange={setFilter} options={options} found={completedWorkouts.length}>
            {completedWorkouts.length > 1 && (
              <button
                type="button"
                onClick={() => setDateSort((prev) => (prev === "desc" ? "asc" : "desc"))}
                className="min-h-11 flex items-center gap-1.5 text-[14px] font-semibold border-none bg-transparent cursor-pointer pl-2 pr-0 whitespace-nowrap"
                style={{ color: "var(--gg-text-sub)" }}
              >
                {dateSort === "desc" ? "Od najnowszych" : "Od najstarszych"}
                <svg className="gg-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4" />
                </svg>
              </button>
            )}
          </HistoryFilters>
        )}

        {allCompleted > 0 && completedWorkouts.length === 0 ? (
          <div className="gg-empty rounded-2xl p-6 text-center" data-testid="history-no-match" style={{ background: "var(--gg-surface)", border: "1px dashed var(--gg-border-med)" }}>
            <p className="text-[14px] font-semibold mb-2" style={{ color: "var(--gg-text)" }}>
              Brak treningów dla tych filtrów
            </p>
            <button type="button" onClick={() => setFilter(EMPTY_HISTORY_FILTER)} className="text-[13px] font-semibold bg-transparent border-none cursor-pointer" style={{ color: "var(--gg-a1)" }}>
              Wyczyść filtry
            </button>
          </div>
        ) : completedWorkouts.length === 0 ? (
          <div
            className="gg-empty rounded-2xl p-8 text-center"
            style={{ background: "var(--gg-surface)", border: "1px dashed var(--gg-border-med)" }}
          >
            <EmptyState
              title="Brak ukończonych treningów"
              description="Rozpocznij swój pierwszy trening przyciskiem „Trenuj” na dole."
              icon={
                <svg className="gg-icon" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--gg-text-muted)" }}>
                  <path d="M6 5v14M18 5v14M2 9h4M18 9h4M2 15h4M18 15h4M6 12h12"/>
                </svg>
              }
            />
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {months.map((m) => (
              <section key={m.key} aria-label={m.label}>
                <div className="flex items-baseline justify-between gap-3 mb-2">
                  <h2 className="gg-section-label m-0 text-[13px] font-bold" style={{ color: "var(--gg-text-sub)" }}>{m.label}</h2>
                  <span className="text-[13px] num-tabular" style={{ color: "var(--gg-text-muted)" }}>
                    {m.rows.length} {workoutsWord(m.rows.length)}
                  </span>
                </div>
                <div className="gg-card gg-look-card overflow-hidden">
                  {m.rows.map(({ workout, day, weekday }, i) => (
                    <WorkoutRow key={workout.id} workout={workout} day={day} weekday={weekday} divided={i > 0} onSelect={onSelectWorkout} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});
