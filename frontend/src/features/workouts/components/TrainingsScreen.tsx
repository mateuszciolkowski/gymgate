import { memo, useMemo, useState } from "react";
import { EmptyState } from "@/components/ui";
import { useData } from "@/contexts/data";
import type { Workout } from "@/types";
import { ThemedIcon } from "@/components/icons/ThemedIcon";
import { exercisesWord, setsWord } from "@/utils/plural";
import { EMPTY_HISTORY_FILTER, filterHistory, historyOptions } from "@/utils/historyFilter";
import { HistoryFilters } from "./HistoryFilters";

interface TrainingsScreenProps {
  onSelectWorkout: (workoutId: string) => void;
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("pl-PL", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDuration(seconds: number | null | undefined): string {
  if (!seconds) return "";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m} min`;
}

const WorkoutCard = memo(function WorkoutCard({
  workout,
  onClick,
}: {
  workout: Workout;
  onClick: () => void;
}) {
  const exercisesCount = workout.items.length;
  const setsCount = workout.items.reduce((s, i) => s + i.sets.length, 0);
  const duration = formatDuration(workout.durationSeconds);

  return (
    <button
      onClick={onClick}
      className="w-full text-left cursor-pointer transition-all duration-150 active:scale-[0.99] group gg-card gg-look-card p-4 flex items-center justify-between"
    >
      <div className="flex-1 min-w-0 pr-3">
        <div className="flex items-center gap-2 mb-1">
          <span
            className="font-barlow font-bold text-[15px] truncate tracking-tight"
            style={{ color: "var(--gg-text)" }}
          >
            {workout.workoutName || "Trening"}
          </span>
          {duration && (
            <span
              className="gg-chip gg-look-fill text-label font-medium px-2 py-0.5 rounded-full whitespace-nowrap num-tabular"
              style={{ color: "var(--gg-text-sub)" }}
            >
              {duration}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-[12px]" style={{ color: "var(--gg-text-muted)" }}>
          <span>{formatDate(workout.workoutDate)}</span>
          {workout.gymName && (
            <>
              <span>•</span>
              <span className="truncate">{workout.gymName}</span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <div className="text-right">
          <div
            className="font-barlow font-extrabold text-[15px] num-tabular"
            style={{ color: "var(--gg-text)" }}
          >
            {exercisesCount} <span className="text-label font-normal text-muted-foreground" style={{ color: "var(--gg-text-muted)" }}>ćw.</span>
          </div>
          <div className="text-label font-medium num-tabular" style={{ color: "var(--gg-text-sub)" }}>
            {setsCount} {setsWord(setsCount)}
          </div>
        </div>

        <div
          className="gg-icon-btn gg-row-chevron gg-look-fill w-8 h-8 rounded-xl flex items-center justify-center transition-colors group-hover:bg-[var(--gg-surface3)]"
          style={{ color: "var(--gg-text-muted)" }}
        >
          <ThemedIcon id="chevronRight" size={14}>
            <svg className="gg-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </ThemedIcon>
        </div>
      </div>
    </button>
  );
});

/** The workout in progress: a prominent card that goes back to it (Start and Treningi). */
export function DraftWorkoutCard({ workout, onClick }: { workout: Workout; onClick: () => void }) {
  const loggedSets = workout.items.reduce((s, i) => s + i.sets.length, 0);
  return (
    <button
      onClick={onClick}
      className="gg-card gg-card-active gg-look-active w-full text-left cursor-pointer transition-all duration-150 active:scale-[0.99] rounded-2xl p-4 flex items-center justify-between"
    >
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

      <div
        className="gg-btn-secondary px-3 py-1.5 rounded-xl font-bold text-[12px] flex items-center gap-1.5 shrink-0 shadow-sm"
        style={{
          background: "var(--gg-active-border)",
          color: "#000",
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
  const [dateSort, setDateSort] = useState<"desc" | "asc">("desc");
  const [filter, setFilter] = useState(EMPTY_HISTORY_FILTER);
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
      {/* Top Header */}
      <div className="mb-4">
        <h1
          className="gg-screen-title font-barlow font-extrabold text-[30px] tracking-tight leading-none"
          style={{ color: "var(--gg-text)" }}
        >
          Historia
        </h1>
      </div>

      {/* Active draft workouts */}
      {draftWorkouts.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-2.5">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span className="gg-section-label text-label font-bold" style={{ color: "var(--gg-text-sub)" }}>
              Trening w toku
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {draftWorkouts.map((workout) => (
              <DraftWorkoutCard key={workout.id} workout={workout} onClick={() => onSelectWorkout(workout.id)} />
            ))}
          </div>
        </div>
      )}

      {/* Completed workouts history */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="gg-section-label text-label font-bold" style={{ color: "var(--gg-text-muted)" }}>
              Historia sesji
            </span>
            <span
              className="gg-chip gg-look-fill text-label font-bold px-2 py-0.5 rounded-lg num-tabular"
              style={{ color: "var(--gg-text-sub)" }}
            >
              {completedWorkouts.length}
            </span>
          </div>

          {completedWorkouts.length > 1 && (
            <button
              onClick={() => setDateSort((prev) => (prev === "desc" ? "asc" : "desc"))}
              className="flex items-center gap-1 text-label font-semibold border-none bg-transparent cursor-pointer px-2 py-1 rounded-lg transition-colors"
              style={{ color: "var(--gg-text-sub)" }}
            >
              <span>{dateSort === "desc" ? "Od najnowszych" : "Od najstarszych"}</span>
              <svg className="gg-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points={dateSort === "desc" ? "6 9 12 15 18 9" : "18 15 12 9 6 9"}/>
              </svg>
            </button>
          )}
        </div>

        {allCompleted > 0 && <HistoryFilters filter={filter} onChange={setFilter} options={options} />}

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
          <div className="flex flex-col gap-2.5">
            {completedWorkouts.map((workout) => (
              <WorkoutCard
                key={workout.id}
                workout={workout}
                onClick={() => onSelectWorkout(workout.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
});
