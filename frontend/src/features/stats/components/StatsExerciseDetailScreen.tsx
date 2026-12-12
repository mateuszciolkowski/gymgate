import { memo, useEffect, useMemo, useState } from "react";
import { useData, useStatsData } from "@/contexts/data";
import type { ExerciseStats } from "@/types";
import { bestE1RM, exerciseInsights, sessionSeries, type ExerciseInsights, type StrengthMetric } from "@/utils/strengthMetrics";
import { plural } from "@/utils/plural";
import { CHART_RANGES, filterByRange, type ChartRange } from "@/utils/chartScale";
import { StatsProgressChart } from "./StatsProgressChart";
import { formatNumber } from "@/utils/numberFormat";

const METRICS: Array<{ key: StrengthMetric; button: string; label: string }> = [
  { key: "weight", button: "Ciężar", label: "Ciężar podnoszony w czasie" },
  { key: "e1rm", button: "1RM", label: "Szac. 1RM w czasie" },
];

const pct = (v: number | null) => (v === null ? "—" : `${v > 0 ? "+" : ""}${formatNumber(v)}%`);
const daysAgo = (d: number) => (d === 0 ? "dziś" : d === 1 ? "wczoraj" : `${d} dni temu`);

/** Trend tiles (same labels and texts as the app's StatsExerciseScreen). */
function insightCards(i: ExerciseInsights) {
  return [
    { id: "change4w", label: "1RM · 4 tyg.", value: pct(i.e1rmChange4w) },
    { id: "change12w", label: "1RM · 12 tyg.", value: pct(i.e1rmChange12w) },
    {
      id: "since-record",
      label: "Od rekordu",
      value: i.sessionsSinceRecord === null ? "—" : `${i.sessionsSinceRecord} ${plural(i.sessionsSinceRecord, "sesja", "sesje", "sesji")}`,
    },
    { id: "per-week", label: "Częstość", value: `${formatNumber(i.perWeek4w)}× / tydz.` },
    { id: "last", label: "Ostatni raz", value: i.daysSinceLast === null ? "—" : daysAgo(i.daysSinceLast), wide: true },
  ];
}

interface StatsExerciseDetailScreenProps {
  exerciseId: string;
  onBack: () => void;
}

const getExerciseStat = (stats: ExerciseStats[], exerciseId: string) =>
  stats.find((entry) => entry.exerciseId === exerciseId) ?? null;

export const StatsExerciseDetailScreen = memo(function StatsExerciseDetailScreen({
  exerciseId,
  onBack,
}: StatsExerciseDetailScreenProps) {
  const { stats, getExerciseProgression } = useStatsData();
  const { workouts } = useData();
  const [dateSort, setDateSort] = useState<"desc" | "asc">("desc");
  const [metric, setMetric] = useState<StrengthMetric>("weight");
  const [range, setRange] = useState<{ key: ChartRange; now: number }>(() => ({ key: "ALL", now: Date.now() }));
  const [progression, setProgression] = useState<
    Awaited<ReturnType<typeof getExerciseProgression>> | null
  >(null);

  const exerciseStat = useMemo(() => getExerciseStat(stats, exerciseId), [stats, exerciseId]);

  const setHistoryByWorkoutId = useMemo(() => {
    const map = new Map<string, string>();
    workouts.forEach((workout) => {
      const item = workout.items.find((entry) => entry.exerciseId === exerciseId);
      if (!item || item.sets.length === 0) return;
      const setSummary = [...item.sets]
        .sort((a, b) => a.setNumber - b.setNumber)
        .map((set) => `${formatNumber(set.weight)} kg × ${set.repetitions}`)
        .join(", ");
      map.set(workout.id, setSummary);
    });
    return map;
  }, [workouts, exerciseId]);

  const allChartPoints = useMemo(() => sessionSeries(workouts, exerciseId, metric), [workouts, exerciseId, metric]);
  const chartPoints = useMemo(() => filterByRange(allChartPoints, range.key, range.now), [allChartPoints, range]);
  const e1rm = useMemo(() => bestE1RM(workouts, exerciseId), [workouts, exerciseId]);
  const insights = useMemo(
    () => insightCards(exerciseInsights(sessionSeries(workouts, exerciseId, "e1rm"), new Date())),
    [workouts, exerciseId],
  );

  const sortedRecentPoints = useMemo(() => {
    const points = progression?.points ?? [];
    const newestFirst = [...points].sort(
      (a, b) => new Date(b.workoutDate).getTime() - new Date(a.workoutDate).getTime(),
    );
    const recent = newestFirst.slice(0, 8);
    return dateSort === "asc"
      ? recent.sort((a, b) => new Date(a.workoutDate).getTime() - new Date(b.workoutDate).getTime())
      : recent;
  }, [progression, dateSort]);

  useEffect(() => {
    getExerciseProgression(exerciseId, "maxSetWeight")
      .then(setProgression)
      .catch(() => setProgression(null));
  }, [exerciseId, getExerciseProgression]);

  const statCards = [
    { label: "Maks. ciężar", value: `${formatNumber(exerciseStat?.maxWeight ?? 0)} kg`, highlight: true },
    { label: "Szac. 1RM", value: `${formatNumber(e1rm)} kg` },
    { label: "Powt. przy PR", value: String(exerciseStat?.maxWeightReps ?? 0) },
    { label: "Sesje", value: String(exerciseStat?.totalWorkouts ?? 0) },
    { label: "Ostatnio", value: `${formatNumber(exerciseStat?.lastWeight ?? 0)} kg × ${exerciseStat?.lastReps ?? 0}`, wide: true },
  ];

  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-5">
        <button
          onClick={onBack}
          className="hit-44 flex items-center justify-center w-9 h-9 rounded-xl flex-shrink-0 cursor-pointer border-none transition-colors"
          style={{ background: "var(--gg-surface2)", color: "var(--gg-text)" }}
          title="Wróć"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6"/>
          </svg>
        </button>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "var(--gg-text-muted)" }}>
            Historia ćwiczenia
          </p>
          <h2
            className="font-barlow font-bold text-[20px] truncate leading-tight"
            style={{ color: "var(--gg-text)" }}
          >
            {exerciseStat?.exercise?.name ?? "Szczegóły ćwiczenia"}
          </h2>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-2.5 mb-4">
        {statCards.map((card, i) => (
          <div
            key={i}
            className={`rounded-2xl p-3.5 transition-all${card.wide ? " col-span-2" : ""}`}
            style={{
              background: "var(--gg-surface)",
              border: "1px solid var(--gg-border)",
              boxShadow: "var(--gg-shadow)",
            }}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--gg-text-muted)" }}>
              {card.label}
            </p>
            <p
              className="font-barlow font-black text-[20px] leading-tight num-tabular"
              style={{ color: card.highlight ? "var(--gg-a2)" : "var(--gg-text)" }}
            >
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Trend */}
      <p className="text-[11px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--gg-text-muted)" }}>
        Trend
      </p>
      <div className="grid grid-cols-2 gap-2.5 mb-4">
        {insights.map((card) => (
          <div
            key={card.id}
            data-testid={`insight-${card.id}`}
            className={`rounded-2xl p-3.5${card.wide ? " col-span-2" : ""}`}
            style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border)", boxShadow: "var(--gg-shadow)" }}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--gg-text-muted)" }}>
              {card.label}
            </p>
            <p className="font-barlow font-black text-[20px] leading-tight num-tabular" style={{ color: "var(--gg-text)" }}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Chart */}
      <div className="mb-4">
        <div className="flex rounded-lg overflow-hidden p-0.5 mb-2" style={{ background: "var(--gg-surface2)" }}>
          {METRICS.map((m) => (
            <button
              key={m.key}
              type="button"
              aria-pressed={metric === m.key}
              onClick={() => setMetric(m.key)}
              className="flex-1 px-2.5 py-1.5 text-[11px] font-bold border-none cursor-pointer rounded-lg transition-all"
              style={{
                background: metric === m.key ? "var(--gg-a1)" : "transparent",
                color: metric === m.key ? "#fff" : "var(--gg-text-muted)",
              }}
            >
              {m.button}
            </button>
          ))}
        </div>
        <div className="flex rounded-lg overflow-hidden p-0.5 mb-2" style={{ background: "var(--gg-surface2)" }}>
          {CHART_RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              aria-pressed={range.key === r.key}
              onClick={() => setRange({ key: r.key, now: Date.now() })}
              className="flex-1 px-2 py-1 text-[11px] font-bold border-none cursor-pointer rounded-lg transition-all"
              style={{
                background: range.key === r.key ? "var(--gg-surface)" : "transparent",
                color: range.key === r.key ? "var(--gg-a2)" : "var(--gg-text-muted)",
              }}
            >
              {r.label}
            </button>
          ))}
        </div>
        <StatsProgressChart
          points={chartPoints}
          label={METRICS.find((m) => m.key === metric)!.label}
          height={180}
          ySuffix=" kg"
          emptyText={allChartPoints.length > 0 ? "Brak sesji w wybranym okresie" : undefined}
        />
      </div>

      {/* History table */}
      <div
        className="rounded-2xl mb-6 overflow-hidden"
        style={{
          background: "var(--gg-surface)",
          border: "1px solid var(--gg-border)",
          boxShadow: "var(--gg-shadow)",
        }}
      >
        <div
          className="flex items-center justify-between px-4 py-3 border-b"
          style={{ borderColor: "var(--gg-border)" }}
        >
          <p className="text-[12px] font-bold uppercase tracking-wider" style={{ color: "var(--gg-text-muted)" }}>
            Ostatnie sesje
          </p>
          <div className="flex rounded-lg overflow-hidden p-0.5" style={{ background: "var(--gg-surface2)" }}>
            {(["desc", "asc"] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => setDateSort(dir)}
                className="px-2.5 py-1 text-[11px] font-bold border-none cursor-pointer rounded-lg transition-all"
                style={{
                  background: dateSort === dir ? "var(--gg-a1)" : "transparent",
                  color: dateSort === dir ? "#fff" : "var(--gg-text-muted)",
                }}
              >
                {dir === "desc" ? "Najnowsze" : "Najstarsze"}
              </button>
            ))}
          </div>
        </div>

        {sortedRecentPoints.length === 0 ? (
          <p className="text-[13px] text-center py-6" style={{ color: "var(--gg-text-muted)" }}>
            Brak historii dla tego ćwiczenia.
          </p>
        ) : (
          sortedRecentPoints.map((point, i) => (
            <div
              key={point.workoutId}
              className="flex items-center justify-between px-4 py-3 text-[13px] num-tabular"
              style={{
                borderTop: i === 0 ? "none" : "1px solid var(--gg-border)",
              }}
            >
              <span className="text-[12px] font-medium" style={{ color: "var(--gg-text-muted)" }}>
                {new Date(point.workoutDate).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" })}
              </span>
              <span className="font-bold" style={{ color: "var(--gg-text)" }}>
                {setHistoryByWorkoutId.get(point.workoutId) ??
                  `${formatNumber(point.maxSetWeight)} kg × ${point.repetitionsAtMaxSet}`}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
});
