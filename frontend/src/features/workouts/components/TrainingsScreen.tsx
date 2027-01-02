import { workSets } from "@/utils/timedSets";
import { memo, useEffect, useMemo, useRef } from "react";
import { useKeptState } from "@/hooks/useKeptState";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/data";
import type { Workout } from "@/types";
import { RowChevron } from "@/components/icons";
import { ThemedIcon } from "@/components/icons/ThemedIcon";
import { fmtDuration } from "@/utils/formatDuration";
import { exercisesWord, setsWord, workoutsWord } from "@/utils/plural";
import { goalHistory } from "@/utils/progressionStore";
import { useRecordPlace } from "@/utils/recordPlaceStore";
import { recordsLine, workoutRecords, type WorkoutRecord } from "@/utils/workoutSummary";
import { EMPTY_HISTORY_FILTER, filterChips, filterHistory, historyMonths, historyOptions, type HistoryMonth } from "@/utils/historyFilter";
import { FirstWeekCard } from "./FirstWeekCard";
import { HistoryFilters } from "./HistoryFilters";

interface TrainingsScreenProps {
  /** Opens the new-workout window. */
  onNewWorkout: () => void;
  /** The workout open beside the list on a computer (ADR 095). */
  selectedId?: string | null;
  onSelectWorkout: (workoutId: string) => void;
}

/** The months down to the week that completes `rows` workouts. */
function firstRows(months: HistoryMonth<Workout>[], rows: number): HistoryMonth<Workout>[] {
  let left = rows;
  return months.flatMap((m) => {
    const weeks = m.weeks.filter((w) => {
      const drawn = left > 0;
      left -= drawn ? w.rows.length : 0;
      return drawn;
    });
    return weeks.length > 0 ? [{ ...m, weeks }] : [];
  });
}

/** Workouts drawn at first and added when the end of the list comes near. */
const HISTORY_STEP = 60;

/** Calls `onNear` when the end of the list is about two screens away: the box reaches up over the rows before it. */
function MoreBelow({ onNear }: { onNear: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && onNear());
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [onNear]);
  return (
    <div className="relative" aria-hidden="true">
      <div ref={ref} data-testid="history-more" className="absolute left-0 bottom-0 w-px h-[1600px] pointer-events-none" />
    </div>
  );
}

const WorkoutRow = memo(function WorkoutRow({
  workout,
  day,
  weekday,
  records,
  divided,
  selected,
  onSelect,
}: {
  workout: Workout;
  day: number;
  weekday: string;
  /** Exercises with a new best set in this workout. */
  records: readonly WorkoutRecord[] | undefined;
  divided: boolean;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const exercisesCount = workout.items.length;
  const setsCount = workout.items.reduce((s, i) => s + workSets(i.sets).length, 0);
  const duration = workout.durationSeconds ? fmtDuration(workout.durationSeconds) : "";

  return (
    <button
      type="button"
      aria-current={selected || undefined}
      onClick={() => onSelect(workout.id)}
      className="gg-row w-full py-2.5 px-3 flex items-center gap-3 text-left border-none cursor-pointer"
      style={{ minHeight: 68, background: selected ? "var(--gg-surface3)" : "transparent", borderTop: divided ? "1px solid var(--gg-border)" : undefined }}
    >
      <span className="w-11 h-12 shrink-0 rounded-xl flex flex-col items-center justify-center num-tabular" style={{ background: "var(--gg-surface2)" }}>
        <span className="font-barlow font-bold text-[18px] leading-[22px]" style={{ color: "var(--gg-text)" }}>{day}</span>{" "}
        <span className="text-[12px] leading-4" style={{ color: "var(--gg-text-sub)" }}>{weekday}</span>
      </span>
      <span className="flex-1 min-w-0">
        <span className="block font-barlow font-bold text-[16px] truncate" style={{ color: "var(--gg-text)" }}>
          {workout.workoutName || "Trening"}
        </span>
        <span className="block text-[13px] num-tabular" style={{ color: "var(--gg-text-sub)" }}>
          {exercisesCount} {exercisesWord(exercisesCount)} · {setsCount} {setsWord(setsCount)}{duration && ` · ${duration}`}
        </span>
        {/* One line however many there are (#576); which ones and their results are in the workout. */}
        {records && (
          <span data-testid="workout-records" className="flex items-center gap-1 text-[13px] num-tabular" style={{ color: "var(--gg-text-sub)" }}>
            <svg className="gg-icon shrink-0" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: "var(--gg-medal)" }}>
              <circle cx="12" cy="9" r="6" />
              <path d="M8.5 14L7 22l5-3 5 3-1.5-8" />
            </svg>
            <span className="truncate">{recordsLine(records, workout.items)}</span>
          </span>
        )}
        {/* A line of its own: at the end of the counts a gym's name was cut off (ADR 084). */}
        {workout.gymName && (
          <span data-testid="workout-gym" className="flex items-center gap-1 text-[13px]" style={{ color: "var(--gg-text-muted)" }}>
            <svg className="gg-icon shrink-0" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            <span className="sr-only">Siłownia: </span>
            <span className="truncate">{workout.gymName}</span>
          </span>
        )}
      </span>
      <RowChevron />
    </button>
  );
});

/** "Grudzień 2026 · 9 treningów" over the weeks of a month. */
const MonthTitle = ({ month }: { month: HistoryMonth<Workout> }) => (
  <h2 className="m-0 font-barlow font-bold text-[18px] leading-6" style={{ color: "var(--gg-text)" }}>
    {month.label}
    <span className="text-[13px] font-medium whitespace-nowrap num-tabular" style={{ color: "var(--gg-text-muted)" }}>
      {" "}· {month.count} {workoutsWord(month.count)}
    </span>
  </h2>
);

/** The workout in progress: a card that goes back to it; `compact` is the single line above the history (ADR 078). */
export function DraftWorkoutCard({ workout, onClick, compact = false }: { workout: Workout; onClick: () => void; compact?: boolean }) {
  const loggedSets = workout.items.reduce((s, i) => s + workSets(i.sets).length, 0);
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
            {workout.workoutName || "Trening"}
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
            {workout.workoutName || "Trening"}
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
  onNewWorkout,
  selectedId,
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
  const { user } = useAuth();
  const place = useRecordPlace(workouts);
  const records = useMemo(() => workoutRecords(workouts, place), [workouts, place]);
  // A filtered list shows a part of each week, so the weeks have no goal result then.
  const filtered = filterChips(filter, options).length > 0;
  const months = useMemo(
    () => historyMonths(completedWorkouts, new Date(), filtered ? null : { all: workouts, goals: goalHistory(user?.weeklyGoals) }),
    [completedWorkouts, workouts, filtered, user?.weeklyGoals],
  );

  // A long history is drawn in parts: all of it at once stops the screen for a second. Without the observer, all of it.
  const [shown, setShown] = useKeptState("history.shown", HISTORY_STEP);
  const hasMore = typeof IntersectionObserver !== "undefined" && completedWorkouts.length > shown;
  const shownMonths = useMemo(() => (hasMore ? firstRows(months, shown) : months), [months, shown, hasMore]);

  if (loading) {
    return (
      <div className="px-5 pt-6 screen-enter">
        <div className="flex items-center justify-center py-24">
          <div className="flex flex-col items-center gap-3">
            <div
              className="w-9 h-9 rounded-full border-2 border-t-transparent animate-spin"
              style={{ borderColor: "var(--gg-a1)", borderTopColor: "transparent" }}
            />
            <p className="text-[13px] font-medium" style={{ color: "var(--gg-text-muted)" }}>Wczytywanie treningów…</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto wide:pb-10">
      {/* No visible title: the "Treningi | Statystyki" switch above names the screen (owner, 20.12.2026). */}
      <h1 className="gg-screen-title sr-only wide:not-sr-only wide:!mb-4 font-barlow font-extrabold text-[30px] tracking-tight leading-none" style={{ color: "var(--gg-text)" }}>Historia</h1>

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
          <HistoryFilters filter={filter} onChange={setFilter} options={options} found={completedWorkouts.length} title={months[0] && <MonthTitle month={months[0]} />}>
            {completedWorkouts.length > 1 && (
              <button
                type="button"
                aria-label={dateSort === "desc" ? "Sortuj, teraz od najnowszych" : "Sortuj, teraz od najstarszych"}
                onClick={() => setDateSort((prev) => (prev === "desc" ? "asc" : "desc"))}
                className="shrink-0 w-11 h-11 flex items-center justify-center rounded-xl bg-transparent border-none cursor-pointer"
                style={{ color: dateSort === "desc" ? "var(--gg-text-sub)" : "var(--gg-a2)" }}
              >
                <svg className="gg-icon" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={dateSort === "desc" ? "M6 5v14M3 16l3 3 3-3M13 6h8M13 12h6M13 18h4" : "M6 19V5M3 8l3-3 3 3M13 6h4M13 12h6M13 18h8"} />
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
          <FirstWeekCard onStart={draftWorkouts.length > 0 ? undefined : onNewWorkout} />
        ) : (
          <div className="flex flex-col gap-6">
            {shownMonths.map((m, i) => (
              <section key={m.key} aria-label={m.label} className="flex flex-col gap-4">
                {i > 0 && <MonthTitle month={m} />}
                {m.weeks.map((w) => (
                  <div key={w.key} data-testid="history-week">
                    <div className="flex items-baseline justify-between gap-3 mb-2 px-1">
                      <h3 className="gg-section-label m-0 text-[14px] font-semibold" style={{ color: "var(--gg-text-sub)" }}>{w.label}</h3>
                      {w.result && (
                        <span className="shrink-0 flex items-center gap-1 text-[13px] num-tabular" style={{ color: w.goalDone ? "var(--gg-a2)" : "var(--gg-text-muted)", fontWeight: w.goalDone ? 700 : 400 }}>
                          {w.goalDone && (
                            <svg className="self-center" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          )}
                          {w.result}
                        </span>
                      )}
                    </div>
                    <div className="gg-card gg-look-card overflow-hidden">
                      {w.rows.map(({ workout, day, weekday }, j) => (
                        <WorkoutRow key={workout.id} workout={workout} day={day} weekday={weekday} records={records.get(workout.id)} divided={j > 0} selected={workout.id === selectedId} onSelect={onSelectWorkout} />
                      ))}
                    </div>
                  </div>
                ))}
              </section>
            ))}
            {hasMore && <MoreBelow onNear={() => setShown((n) => n + HISTORY_STEP)} />}
          </div>
        )}
      </div>
    </div>
  );
});
