import { useMemo, useState } from "react";
import type { Workout } from "@/types";
import { Button, FilterChip, Modal, ScreenHeader } from "@/components/ui";
import { SessionHistoryCard } from "@/features/stats/components/SessionHistoryCard";
import { StatsProgressChart } from "@/features/stats/components/StatsProgressChart";
import { CHART_RANGES, filterByRange, type ChartRange } from "@/utils/chartScale";
import { bestE1RM, localExerciseStats, sessionSeries } from "@/utils/strengthMetrics";
import { formatRest } from "@/utils/restTimer";
import { timedStats } from "@/utils/timedSets";
import { ExerciseSettingsCard } from "./ClientSettings";
import { ClientTip } from "./ClientTip";
import type { PersonApi } from "./coachApi";
import { recordText, repsSeries, type TrainedExercise } from "./trainedExercises";
import { useStatsUnit } from "@/utils/weightUnitStore";
import { pointsInUnit, weightText } from "@/utils/weightUnit";

type Metric = "weight" | "added" | "e1rm" | "reps" | "time";
const LABELS: Record<Metric, { button: string; label: string }> = {
  weight: { button: "Ciężar", label: "Ciężar podnoszony w czasie" },
  added: { button: "Dołożony ciężar", label: "Dołożony ciężar w czasie" },
  e1rm: { button: "1RM", label: "Szac. 1RM w czasie" },
  reps: { button: "Powtórzenia", label: "Powtórzenia w czasie" },
  time: { button: "Czas", label: "Najdłuższy czas na treningu" },
};
/** In full words: in the window there is room, and the chosen one stands alone on the screen. */
const RANGE_NAMES: Record<ChartRange, string> = { "1M": "Ostatni miesiąc", "3M": "3 miesiące", "6M": "6 miesięcy", "1Y": "Rok", ALL: "Cały okres" };
const ORDERS: { key: "desc" | "asc"; label: string }[] = [{ key: "desc", label: "Najnowsze" }, { key: "asc", label: "Najstarsze" }];
const noGym = () => null; // the coach never gets the gyms

function Choice<T extends string>({ title, options, value, onChange }: { title: string; options: { key: T; label: string }[]; value: T; onChange: (key: T) => void }) {
  return (
    <div role="group" aria-label={title}>
      <h4 className="m-0 mb-2 text-[13px] font-bold" style={{ color: "var(--gg-text-sub)" }}>{title}</h4>
      <div className="grid grid-cols-2 gap-2 [&>:last-child:nth-child(odd)]:col-span-2">
        {options.map((o) => <FilterChip key={o.key} quiet label={o.label} isActive={o.key === value} onClick={() => onChange(o.key)} />)}
      </div>
    </div>
  );
}

/** Records, chart and sessions of one exercise of a trainee; the same calculations as the user's own statistics. */
export function ClientExercise({ clientId, api, exercise, workouts, onBack }: { clientId: string; api: PersonApi; exercise: TrainedExercise; workouts: Workout[]; onBack: () => void }) {
  const { id, name, bodyweight } = exercise;
  const unit = useStatsUnit();
  const stats = localExerciseStats(workouts, id);
  const times = useMemo(() => (exercise.timed ? timedStats(workouts).get(id) : undefined), [exercise.timed, workouts, id]);
  const loaded = (stats?.maxWeight ?? 0) > 0;
  const metrics: Metric[] = times ? ["time"] : !loaded ? ["reps"] : bodyweight ? ["reps", "added"] : ["weight", "e1rm"];
  const [metric, setMetric] = useState<Metric>(metrics[0]!);
  const [order, setOrder] = useState<"desc" | "asc">("desc");
  const [filtering, setFiltering] = useState(false);
  const [range, setRange] = useState<{ key: ChartRange; now: number }>(() => ({ key: "ALL", now: Date.now() }));
  const all = useMemo(() => (times ? times.points : metric === "reps" ? repsSeries(workouts, id) : sessionSeries(workouts, id, metric === "e1rm" ? "e1rm" : "weight")), [workouts, id, metric, times]);
  const points = useMemo(() => {
    const shown = filterByRange(all, range.key, range.now);
    return metric === "reps" || metric === "time" ? shown : pointsInUnit(shown, unit);
  }, [all, range, metric, unit]);
  const tiles = [
    { label: "Rekord", value: recordText(workouts, exercise, unit) },
    ...(times || bodyweight || !loaded ? [] : [{ label: "Szac. 1RM", value: weightText(bestE1RM(workouts, id), unit) }]),
    { label: "Treningi", value: String(times?.workouts ?? stats?.totalWorkouts ?? 0) },
  ];

  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      <ScreenHeader title={name} onBack={onBack} />
      <div className="flex gap-2.5 mb-4">
        {tiles.map((t) => (
          <div key={t.label} className="gg-card gg-stat gg-look-card flex-auto min-w-0 p-3">
            <p className="m-0 mb-1 text-label font-bold" style={{ color: "var(--gg-text-muted)" }}>{t.label}</p>
            <p className="gg-stat-value m-0 font-barlow font-black text-[16px] leading-tight num-tabular whitespace-nowrap" style={{ color: "var(--gg-text)" }}>{t.value}</p>
          </div>
        ))}
      </div>
      {api.tips && api.saveTip && <ClientTip clientId={clientId} api={{ tips: api.tips, saveTip: api.saveTip }} exercise={exercise} workouts={workouts} />}
      <div className="flex items-center justify-between gap-3 mb-2">
        <span className="text-[14px] font-medium" style={{ color: "var(--gg-text-sub)" }}>{RANGE_NAMES[range.key]}</span>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="hit-44"
          aria-haspopup="dialog"
          onClick={() => setFiltering(true)}
          icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>}
        >
          Filtruj
        </Button>
      </div>
      <Modal isOpen={filtering} onClose={() => setFiltering(false)} title="Filtruj">
        <div className="flex flex-col gap-5">
          <Choice title="Okres" options={CHART_RANGES.map(({ key }) => ({ key, label: RANGE_NAMES[key] }))} value={range.key} onChange={(key) => setRange({ key, now: Date.now() })} />
          {metrics.length > 1 && <Choice title="Co pokazać" options={metrics.map((key) => ({ key, label: LABELS[key].button }))} value={metric} onChange={setMetric} />}
          <Choice title="Kolejność treningów" options={ORDERS} value={order} onChange={setOrder} />
          <Button type="button" fullWidth onClick={() => setFiltering(false)}>Gotowe</Button>
        </div>
      </Modal>
      <StatsProgressChart points={points} label={LABELS[metric].label} height={180} formatter={metric === "time" ? formatRest : undefined} ySuffix={metric === "reps" ? " powt." : ` ${unit}`} emptyText="Brak treningów w tym okresie" />
      {!times && <p className="m-0 mt-2 mb-3 text-[12px]" style={{ color: "var(--gg-text-muted)" }}>
        Liczby mogą być inne niż u tej osoby: {bodyweight ? "wykres nie liczy wagi ciała ani szacowanego maksimum" : "wyniki z różnych maszyn są razem"}.
      </p>}
      <ExerciseSettingsCard clientId={clientId} api={api} exercise={exercise} />
      <SessionHistoryCard workouts={workouts} exerciseId={id} gymOf={noGym} order={order} />
    </div>
  );
}
