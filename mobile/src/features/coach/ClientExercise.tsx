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
import { pwaBarlow, tabularNums, useTheme } from "@/theme";
import { ScreenContainer, ScreenHeader, Segments } from "@/ui";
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
const RANGES = CHART_RANGES.map((r) => ({ id: r.key, label: r.label }));
const noGym = () => null; // the coach never gets the gyms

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
      <View style={styles.choices}>
        {metrics.length > 1 ? <Segments testID="client-metric" options={metrics.map((m) => METRICS[m])} value={metric} onChange={setMetric} /> : null}
        <Segments testID="client-range" options={RANGES} value={range.key} onChange={(key) => setRange({ key, now: Date.now() })} />
      </View>
      <StatsProgressChart points={points} label={METRICS[metric].title} formatter={metric === "time" ? formatRest : undefined} ySuffix={metric === "reps" ? " powt." : ` ${unit}`} emptyText="Brak treningów w tym okresie" />
      <View style={styles.hint}>
        {times ? null : <Note>
          {`Liczby mogą być inne niż u tej osoby: ${bodyweight ? "wykres nie liczy wagi ciała ani szacowanego maksimum" : "wyniki z różnych maszyn są razem"}.`}
        </Note>}
      </View>
      <ClientTip clientId={clientId} exercise={exercise} workouts={workouts} />
      <ExerciseSettingsCard clientId={clientId} exercise={exercise} />
      <SessionHistoryCard rows={workouts} exerciseId={id} gymOf={noGym} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: "row", gap: 10 },
  tile: { flexGrow: 1, flexShrink: 1, paddingHorizontal: 12 },
  value: { fontFamily: pwaBarlow[800], fontSize: 16, lineHeight: 22 },
  choices: { gap: 8, marginBottom: 8 },
  hint: { marginTop: 8, marginBottom: 12 },
});
