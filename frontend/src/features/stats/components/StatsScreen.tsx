import { memo, useMemo, useState, type ReactNode } from "react";
import { useStatsData } from "@/contexts/data";
import type { Workout } from "@/types/workout";
import { LiftedButton } from "./LiftedButton";
import { MusclesCard } from "./MusclesCard";
import { WeeklyChartsCard } from "./WeeklyChartsCard";
import { FirstWeekCard } from "@/features/workouts/components/FirstWeekCard";
import { StreakButton } from "./StreakButton";
import { ThemedIcon } from "@/components/icons/ThemedIcon";
import { useStatsUnit } from "@/utils/weightUnitStore";
import { weightText, type WeightUnit } from "@/utils/weightUnit";
import { repSets, shownTimes, timedStats, timeText } from "@/utils/timedSets";
import { bodyweightRecord } from "@/utils/strengthMetrics";

interface StatsScreenProps {
  onOpenExerciseDetails: (exerciseId: string) => void;
  /** Opens "Ciężary na siłowniach" (#335): a quiet row under the list since #401. */
  onOpenGymWeights?: () => void;
  onOpenMyMachines?: () => void;
  /** Opens the new-workout window, or the workout in progress. */
  onNewWorkout: () => void;
}

function computeFirstSetWeightMap(workouts: Workout[]): Map<string, { weight: string; reps: number }> {
  const completed = workouts
    .filter((w) => w.status === "COMPLETED")
    .sort((a, b) => new Date(b.workoutDate).getTime() - new Date(a.workoutDate).getTime());

  const map = new Map<string, { weight: string; reps: number }>();
  for (const workout of completed) {
    for (const item of workout.items) {
      if (map.has(item.exerciseId)) continue;
      const counted = repSets(item.sets);
      const firstSet = counted.find((s) => s.setNumber === 1) ?? counted[0];
      if (firstSet) {
        map.set(item.exerciseId, { weight: firstSet.weight, reps: firstSet.repetitions });
      }
    }
  }
  return map;
}

/** "60 kg", or "12 powt." for a set without load, where "0 kg" would say nothing (ADR 039). */
const loadText = (weight: string, reps: number, unit: WeightUnit) => (Number(weight) > 0 ? weightText(weight, unit) : `${reps} powt.`);

export const StatsScreen = memo(function StatsScreen({
  onOpenExerciseDetails,
  onOpenGymWeights,
  onOpenMyMachines,
  onNewWorkout,
}: StatsScreenProps) {
  const { exercises, stats, overview, workouts } = useStatsData();
  const unit = useStatsUnit();
  const [showCurrent, setShowCurrent] = useState(false);

  const timedMap = useMemo(() => timedStats(workouts), [workouts]);
  const timedIds = useMemo(() => new Set(exercises.filter((e) => e.timed).map((e) => e.id)), [exercises]);

  const firstSetMap = useMemo(() => computeFirstSetWeightMap(workouts), [workouts]);

  const sortedStats = useMemo(() => {
    const list = [...stats];
    if (showCurrent) {
      return list.sort((a, b) => {
        const wa = Number(firstSetMap.get(a.exerciseId)?.weight ?? 0);
        const wb = Number(firstSetMap.get(b.exerciseId)?.weight ?? 0);
        return wb - wa;
      });
    }
    return list.sort((a, b) => Number(b.maxWeight) - Number(a.maxWeight));
  }, [stats, showCurrent, firstSetMap]);

  const statCards: Array<{ label: string; value: number; sublabel: string; icon: ReactNode; highlight?: boolean }> = [
    {
      label: "Ostatni miesiąc",
      value: overview?.workoutsLastMonth ?? 0,
      sublabel: "treningów",
      icon: (
        <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2s-5 6-5 11a5 5 0 0010 0C17 8 12 2 12 2z"/>
        </svg>
      ),
      highlight: true,
    },
    {
      label: "Ostatni rok",
      value: overview?.workoutsLastYear ?? 0,
      sublabel: "treningów",
      icon: (
        <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="13" width="4" height="7" rx="1"/>
          <rect x="10" y="8" width="4" height="12" rx="1"/>
          <rect x="17" y="4" width="4" height="16" rx="1"/>
        </svg>
      ),
    },
    {
      label: "Łącznie",
      value: overview?.totalSets ?? 0,
      sublabel: "wykonanych serii",
      icon: (
        <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="5" width="18" height="2" rx="1"/>
          <rect x="3" y="11" width="18" height="2" rx="1"/>
          <rect x="3" y="17" width="11" height="2" rx="1"/>
        </svg>
      ),
    },
  ];

  const link = (testId: string, title: string, text: string, onClick: () => void, tour?: string) => (
    <button
      type="button"
      data-testid={testId}
      data-tour={tour}
      onClick={onClick}
      className="hit-44 w-full flex items-center justify-between gap-3 px-1 py-2 text-left cursor-pointer bg-transparent border-0"
    >
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold" style={{ color: "var(--gg-text-sub)" }}>{title}</span>
        <span className="block text-[12px]" style={{ color: "var(--gg-text-muted)" }}>{text}</span>
      </span>
      <span aria-hidden="true" style={{ color: "var(--gg-text-muted)" }}>›</span>
    </button>
  );
  const gymRow = (onOpenGymWeights || onOpenMyMachines) && (
    <div className="mt-6 flex flex-col gap-2">
      {onOpenMyMachines && link("open-my-machines", "Moje maszyny", "Nazwy, zdjęcia i wyniki na każdej maszynie", onOpenMyMachines)}
      {onOpenGymWeights && link("open-gym-weights", "Ciężary na siłowniach", "Ostatnie ciężary na każdej siłowni i maszynie", onOpenGymWeights, "weights")}
    </div>
  );
  // Before the first finished workout there is nothing to count (ADR 141).
  const empty = stats.length === 0 && !workouts.some((w) => w.status === "COMPLETED");

  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto wide:max-w-[1240px] wide:px-8 wide:pb-10">
      {/* Header */}
      <div className="mb-6">
        <h1
          className="gg-screen-title font-barlow font-extrabold text-[30px] tracking-tight leading-none"
          style={{ color: "var(--gg-text)" }}
        >
          Statystyki
        </h1>
      </div>

      {/* On a computer the four numbers stand in one row (ADR 095). */}
      <div className="wide:grid wide:grid-cols-[1.6fr_1fr_1fr_1fr] wide:gap-4 wide:mb-6 wide:[&>*]:mb-0">
      <StreakButton workouts={workouts} />

      {/* Stats grid */}
      {!empty && (
      <div className="grid grid-cols-2 gap-2.5 mb-6 wide:contents">
        {statCards.map((card, i) => (
          <div
            key={i}
            data-testid={`stat-card-${card.label}`}
            className="gg-card gg-stat gg-look-card p-3.5 last:col-span-2 wide:last:col-span-1"
          >
            <div className="flex justify-between items-center min-h-[30px] mb-1">
              <span
                className="text-label font-bold leading-tight pr-1"
                style={{ color: "var(--gg-text-muted)" }}
              >
                {card.label}
              </span>
              <div
                className="gg-chip w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                style={{
                  background: card.highlight ? "var(--gg-tag-bg)" : "var(--gg-surface2)",
                  color: card.highlight ? "var(--gg-a2)" : "var(--gg-text-sub)",
                }}
              >
                {card.icon}
              </div>
            </div>
            <div
              className="gg-stat-value font-barlow font-black text-[24px] leading-tight num-tabular tracking-tight truncate"
              style={{ color: "var(--gg-text)" }}
            >
              {card.value}
            </div>
            <div className="text-label font-medium mt-0.5 truncate" style={{ color: "var(--gg-text-muted)" }}>
              {card.sublabel}
            </div>
          </div>
        ))}
      </div>
      )}

      </div>

      {empty ? <FirstWeekCard onStart={workouts.some((w) => w.status === "DRAFT") ? undefined : onNewWorkout} /> : null}
      {empty ? gymRow : <>
      <LiftedButton workouts={workouts} unit={unit} />

      <div className="wide:grid wide:grid-cols-2 wide:gap-6 wide:items-start">
      <div>
      <WeeklyChartsCard workouts={workouts} />

      <MusclesCard workouts={workouts} />
      </div>

      <div>

      {/* Records / Current toggle */}
      <div className="flex items-center justify-between mb-4">
        <div className="gg-section-label text-[13px] font-bold tracking-tight" style={{ color: "var(--gg-text)" }}>
          {showCurrent ? "Obecne ciężary" : "Twoje rekordy"}
        </div>
        <div className="gg-tabs gg-tabs-soft flex">
          <button
            onClick={() => setShowCurrent(false)}
            aria-pressed={!showCurrent}
            className="gg-tab text-label font-bold px-3 py-1 cursor-pointer transition-all"
          >
            Rekordy
          </button>
          <button
            onClick={() => setShowCurrent(true)}
            aria-pressed={showCurrent}
            className="gg-tab text-label font-bold px-3 py-1 cursor-pointer transition-all"
          >
            Aktualne
          </button>
        </div>
      </div>

      {/* List */}
      <div className="flex flex-col gap-2.5">
        {sortedStats.length === 0 ? (
          <div
            className="gg-empty rounded-2xl text-[13px] text-center py-10 px-4"
            style={{
              background: "var(--gg-surface)",
              border: "1px dashed var(--gg-border)",
              color: "var(--gg-text-muted)",
            }}
          >
            Brak statystyk. Zakończ pierwszy trening, aby zobaczyć rekordy.
          </div>
        ) : (
          sortedStats.map((entry) => {
            const current = firstSetMap.get(entry.exerciseId);
            const times = shownTimes(timedMap.get(entry.exerciseId), timedIds.has(entry.exerciseId), entry.lastReps > 0);
            const displayWeight = times
              ? timeText(showCurrent ? times.last : times.best, unit)
              : showCurrent
              ? (current ? loadText(current.weight, current.reps, unit) : "brak")
              : loadText(entry.maxWeight, bodyweightRecord(workouts, entry.exerciseId)?.reps ?? entry.maxWeightReps, unit);
            const hasData = !showCurrent || !!current || !!times;

            return (
              <button
                key={entry.id}
                onClick={() => onOpenExerciseDetails(entry.exerciseId)}
                className="w-full text-left cursor-pointer flex items-center justify-between transition-all duration-150 gg-card gg-look-card p-4 group"
                style={{ opacity: hasData ? 1 : 0.5 }}
              >
                <span
                  className="text-[14px] font-semibold flex-1 truncate wide:whitespace-normal pr-3"
                  style={{ color: "var(--gg-text)" }}
                >
                  {entry.exercise?.name ?? "Ćwiczenie"}
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`font-bold text-[15px] num-tabular${showCurrent ? "" : " gg-record"}`}
                    style={{ color: !showCurrent ? "var(--gg-a2)" : "var(--gg-text)" }}
                  >
                    {displayWeight}
                  </span>
                  <div
                    className="gg-icon-btn gg-row-chevron gg-look-fill w-7 h-7 rounded-lg flex items-center justify-center transition-colors group-hover:bg-[var(--gg-surface3)]"
                    style={{ color: "var(--gg-text-muted)" }}
                  >
                    <ThemedIcon id="chevronRight" size={12}>
                      <svg className="gg-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </ThemedIcon>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {gymRow}
      </div>
      </div>
      </>}
    </div>
  );
});
