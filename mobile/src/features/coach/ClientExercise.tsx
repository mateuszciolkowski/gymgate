import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { CHART_RANGES, filterByRange, type ChartRange } from "@/domain/chartScale";
import { exerciseStats } from "@/domain/stats";
import { bestE1RM, sessionSeries } from "@/domain/strengthMetrics";
import { formatRest } from "@/domain/restTimer";
import { timedStats } from "@/domain/timedSets";
import type { Workout } from "@/domain/types";
import { SessionHistoryCard } from "@/features/stats/SessionHistoryCard";
import { StatsProgressChart } from "@/features/stats/StatsProgressChart";
import { fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Button, FilterChip, Icon, Modal, ScreenContainer, ScreenHeader } from "@/ui";
import { ExerciseSettingsCard } from "./ClientSettings";
import { ClientTip } from "./ClientTip";
import { Note, useCard } from "./parts";
import { recordText, repsSeries, type TrainedExercise } from "./trainedExercises";
import { useStatsUnit } from "@/features/settings/weightUnitStore";
import { pointsInUnit, weightText } from "@/domain/weightUnit";

const METRICS = {
  weight: { id: "weight", label: "Ciężar", title: "Ciężar podnoszony w czasie" },
  added: { id: "added", label: "Dołożony ciężar", title: "Dołożony ciężar w czasie" },
  e1rm: { id: "e1rm", label: "1RM", title: "Szac. 1RM w czasie" },
  reps: { id: "reps", label: "Powtórzenia", title: "Powtórzenia w czasie" },
  time: { id: "time", label: "Czas", title: "Najdłuższy czas na treningu" },
} as const;
type Metric = keyof typeof METRICS;
/** In full words: in the window there is room, and the chosen one stands alone on the screen. */
const RANGE_NAMES: Record<ChartRange, string> = { "1M": "Ostatni miesiąc", "3M": "3 miesiące", "6M": "6 miesięcy", "1Y": "Rok", ALL: "Cały okres" };
const ORDERS = [{ id: "desc", label: "Najnowsze" }, { id: "asc", label: "Najstarsze" }] as const;
const noGym = () => null; // the coach never gets the gyms

function Choice<T extends string>({ testID, title, options, value, onChange }: { testID: string; title: string; options: readonly { id: T; label: string }[]; value: T; onChange: (id: T) => void }) {
  const c = useTheme().theme.colors;
  return (
    <View>
      <Text accessibilityRole="header" style={[styles.heading, { color: c.textSub }]}>{title}</Text>
      <View style={styles.options}>
        {options.map((o) => (
          <View key={o.id} style={styles.half}><FilterChip quiet testID={`${testID}-${o.id}`} label={o.label} isActive={o.id === value} onPress={() => onChange(o.id)} /></View>
        ))}
      </View>
    </View>
  );
}

/** Records, chart and sessions of one exercise of a trainee; the same calculations as the user's own statistics (PWA ClientExercise). */
export function ClientExercise({ clientId, exercise, workouts, onBack }: { clientId: string; exercise: TrainedExercise; workouts: Workout[]; onBack: () => void }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const card = useCard();
  const { id, name, bodyweight } = exercise;
  const unit = useStatsUnit();
  const stats = useMemo(() => exerciseStats(workouts, id), [workouts, id]);
  const times = useMemo(() => (exercise.timed ? timedStats(workouts).get(id) : undefined), [exercise.timed, workouts, id]);
  const loaded = Number(stats?.maxWeight ?? 0) > 0;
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
    <ScreenContainer>
      <ScreenHeader title={name} onBack={onBack} />
      <View style={styles.tiles}>
        {tiles.map((t) => (
          <View key={t.label} style={[card, styles.tile]}>
            <Note>{t.label}</Note>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.value, display(800), tabularNums, { color: c.text }]}>{t.value}</Text>
          </View>
        ))}
      </View>
      <ClientTip clientId={clientId} exercise={exercise} workouts={workouts} />
      <ExerciseSettingsCard clientId={clientId} exercise={exercise} />
      <View style={styles.filters}>
        <Text style={[styles.range, { color: c.textSub }]}>{RANGE_NAMES[range.key]}</Text>
        <Button testID="client-chart-filter" variant="secondary" size="sm" icon={<Icon name="sortLines" size={16} strokeWidth={2.2} color={c.text} />} onPress={() => setFiltering(true)}>Filtruj</Button>
      </View>
      <Modal isOpen={filtering} onClose={() => setFiltering(false)} title="Filtruj" scroll>
        <View style={styles.window}>
          <Choice testID="client-range" title="Okres" options={CHART_RANGES.map(({ key }) => ({ id: key, label: RANGE_NAMES[key] }))} value={range.key} onChange={(key) => setRange({ key, now: Date.now() })} />
          {metrics.length > 1 ? <Choice testID="client-metric" title="Co pokazać" options={metrics.map((m) => METRICS[m])} value={metric} onChange={setMetric} /> : null}
          <Choice testID="client-order" title="Kolejność treningów" options={ORDERS} value={order} onChange={setOrder} />
          <Button testID="client-chart-done" onPress={() => setFiltering(false)}>Gotowe</Button>
        </View>
      </Modal>
      <StatsProgressChart points={points} label={METRICS[metric].title} formatter={metric === "time" ? formatRest : undefined} ySuffix={metric === "reps" ? " powt." : ` ${unit}`} emptyText="Brak treningów w tym okresie" />
      <View style={styles.hint}>
        {times ? null : <Note>
          {`Liczby mogą być inne niż u tej osoby: ${bodyweight ? "wykres nie liczy wagi ciała ani szacowanego maksimum" : "wyniki z różnych maszyn są razem"}.`}
        </Note>}
      </View>
      <SessionHistoryCard rows={workouts} exerciseId={id} gymOf={noGym} order={order} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: "row", gap: 10 },
  tile: { flexGrow: 1, flexShrink: 1, paddingHorizontal: 12 },
  value: { fontFamily: pwaBarlow[800], fontSize: 16, lineHeight: 22 },
  filters: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 8 },
  range: { fontFamily: fonts.dmSans[500], fontSize: 14, lineHeight: 21 },
  window: { gap: 20 },
  heading: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 20, marginBottom: 8 },
  options: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  half: { flexGrow: 1, flexBasis: "45%" },
  hint: { marginTop: 8, marginBottom: 12 },
});
