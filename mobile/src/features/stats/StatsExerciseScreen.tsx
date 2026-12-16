import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CHART_RANGES, filterByRange, type ChartRange } from "@/domain/chartScale";
import { fmtListDate, plural } from "@/domain/formatters";
import { recentPoints } from "@/domain/stats";
import { exerciseInsights, type ExerciseInsights, type StrengthMetric } from "@/domain/strengthMetrics";
import { fonts, pwaBarlow, tabularNums, toBoxShadow, useTheme } from "@/theme";
import { Icon, useBarClearance } from "@/ui";
import { groupLabel } from "@/domain/exerciseFilter";
import { primaryMuscles } from "@/domain/primaryMuscles";
import { ExercisePhotoButton } from "@/features/workouts/ExercisePhotoButton";
import { useDb } from "@/providers";
import { useExerciseHistory } from "./queries";
import { StatsProgressChart } from "./StatsProgressChart";
import { formatNumber } from "@/domain/numberFormat";
import { HIT_SLOP_Y } from "@/ui/touch";
import { exerciseRepRange } from "@/domain/progression";
import { loadProgressionSettings, saveExerciseRange } from "@/features/settings/progressionStore";
import { RepRangeModal } from "@/features/settings/RepRangeModal";

const METRICS: Array<{ key: StrengthMetric; button: string; label: string }> = [
  { key: "weight", button: "Ciężar", label: "Ciężar podnoszony w czasie" },
  { key: "e1rm", button: "1RM", label: "Szac. 1RM w czasie" },
];

const pct = (v: number | null) => (v === null ? "—" : `${v > 0 ? "+" : ""}${formatNumber(v)}%`);
const daysAgo = (d: number) => (d === 0 ? "dziś" : d === 1 ? "wczoraj" : `${d} dni temu`);

/** Trend tiles (same labels and texts as the PWA's StatsExerciseDetailScreen). */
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

/**
 * Exercise screen (PWA StatsExerciseDetailScreen), opened from Ćwiczenia and Statystyki: muscle groups by role,
 * description, then five tiles, trend tiles, progress chart, last sessions; "Edytuj" for the author or an admin.
 */
export function StatsExerciseScreen({ exerciseId }: { exerciseId: string }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const clearance = useBarClearance();
  const router = useRouter();
  const { stat, exercise, name, isAdmin, points, summaries, series, e1rm } = useExerciseHistory(exerciseId);
  const { userId } = useDb();
  const canEdit = !!exercise && (isAdmin || exercise.creatorUserId === userId);
  const main = exercise ? primaryMuscles(exercise) : [];
  const secondary = exercise ? exercise.muscleGroups.filter((g) => !main.includes(g)) : [];
  const hasHistory = series.weight.length > 0;
  const [metric, setMetric] = useState<StrengthMetric>("weight");
  const [range, setRange] = useState<{ key: ChartRange; now: number }>(() => ({ key: "ALL", now: Date.now() }));
  const chartPoints = useMemo(() => filterByRange(series[metric], range.key, range.now), [series, metric, range]);
  const [order, setOrder] = useState<"desc" | "asc">("desc");
  const [ranges, setRanges] = useState(() => loadProgressionSettings().ranges);
  const [editRange, setEditRange] = useState(false);
  const repRange = exercise ? exerciseRepRange(exercise, ranges) : null;
  const recent = recentPoints(points, order);
  const shadow = toBoxShadow(theme.shadow);
  const insights = useMemo(() => insightCards(exerciseInsights(series.e1rm, new Date())), [series]);

  const cards = [
    { label: "Maks. ciężar", value: `${formatNumber(stat?.maxWeight ?? 0)} kg`, hi: true },
    { label: "Szac. 1RM", value: `${formatNumber(e1rm)} kg` },
    { label: "Powt. przy PR", value: String(stat?.maxWeightReps ?? 0) },
    { label: "Sesje", value: String(stat?.totalWorkouts ?? 0) },
    { label: "Ostatnio", value: `${formatNumber(stat?.lastWeight ?? 0)} kg × ${stat?.lastReps ?? 0}`, wide: true },
  ];

  return (
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 24, paddingBottom: clearance },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Pressable
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Wróć"
          testID="stats-back"
          onPress={() => router.back()}
          style={[styles.back, { backgroundColor: c.surface2 }]}
        >
          <Icon name="chevronLeft" size={18} strokeWidth={2} color={c.text} />
        </Pressable>
        <View style={styles.headerText}>
          <Text
            accessibilityRole="header"
            numberOfLines={2}
            style={[styles.title, { color: c.text }]}
          >
            {name ?? "Szczegóły ćwiczenia"}
          </Text>
        </View>
        {exercise ? <ExercisePhotoButton photos={exercise.photos} exerciseName={exercise.name} thumbnail /> : null}
        {canEdit ? (
          <Pressable
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Edytuj ćwiczenie"
            testID="exercise-open-edit"
            onPress={() => router.push({ pathname: "/exercise-edit", params: { id: exerciseId } })}
            style={[styles.back, { backgroundColor: c.surface2 }]}
          >
            <Icon name="pencil" size={15} strokeWidth={1.8} color={c.text} />
          </Pressable>
        ) : null}
      </View>

      {exercise ? (
        <View style={[styles.info, { backgroundColor: c.surface, borderColor: c.border, boxShadow: shadow }]}>
          <Text testID="exercise-main-groups" style={[styles.infoText, { color: c.text }]}>
            <Text style={{ color: c.textMuted }}>Główne: </Text>
            {main.map(groupLabel).join(", ")}
          </Text>
          {secondary.length > 0 ? (
            <Text testID="exercise-secondary-groups" style={[styles.infoText, { color: c.text }]}>
              <Text style={{ color: c.textMuted }}>Dodatkowe: </Text>
              {secondary.map(groupLabel).join(", ")}
            </Text>
          ) : null}
          {exercise.description ? (
            <Text style={[styles.infoText, styles.infoDescription, { color: c.textSub }]}>{exercise.description}</Text>
          ) : null}
          {repRange ? (
            <Pressable
              testID="exercise-rep-range"
              accessibilityRole="button"
              accessibilityLabel={`Zakres powtórzeń ${repRange.repMin}–${repRange.repMax}, zmień`}
              onPress={() => setEditRange(true)}
              style={styles.rangeRow}
            >
              <Text style={[styles.infoText, styles.flex1, { color: c.text }]}>
                <Text style={{ color: c.textMuted }}>Zakres powtórzeń: </Text>
                {repRange.repMin}–{repRange.repMax} {repRange.custom ? "(własny)" : `(${repRange.compound ? "złożone" : "izolowane"})`}
              </Text>
              <Text style={[styles.infoText, styles.rangeEdit, { color: c.a2 }]}>Zmień</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {editRange && exercise && repRange ? (
        <RepRangeModal
          initial={repRange}
          fallback={exerciseRepRange(exercise, {})}
          onClose={() => setEditRange(false)}
          onSave={(next) => {
            saveExerciseRange(exercise.id, next);
            setRanges(loadProgressionSettings().ranges);
            setEditRange(false);
          }}
        />
      ) : null}

      {hasHistory ? (
      <>
      <View style={styles.grid}>
        {cards.map((card) => (
          <View
            key={card.label}
            style={[
              styles.card,
              card.wide && styles.cardWide,
              { backgroundColor: c.surface, borderColor: c.border, boxShadow: shadow },
            ]}
          >
            <Text style={[styles.cardLabel, { color: c.textMuted }]}>{card.label}</Text>
            <Text style={[styles.cardValue, { color: card.hi ? c.a2 : c.text }, tabularNums]}>
              {card.value}
            </Text>
          </View>
        ))}
      </View>

      <Text style={[styles.overline, styles.sectionLabel, { color: c.textMuted }]}>Trend</Text>
      <View style={styles.grid}>
        {insights.map((card) => (
          <View
            key={card.id}
            testID={`insight-${card.id}`}
            style={[
              styles.card,
              card.wide && styles.cardWide,
              { backgroundColor: c.surface, borderColor: c.border, boxShadow: shadow },
            ]}
          >
            <Text style={[styles.cardLabel, { color: c.textMuted }]}>{card.label}</Text>
            <Text style={[styles.cardValue, { color: c.text }, tabularNums]}>{card.value}</Text>
          </View>
        ))}
      </View>

      <View style={styles.chart}>
        <View style={[styles.sort, styles.metricSwitch, { backgroundColor: c.surface2 }]}>
          {METRICS.map((m) => (
            <Pressable hitSlop={HIT_SLOP_Y}
              key={m.key}
              accessibilityRole="button"
              accessibilityState={{ selected: metric === m.key }}
              testID={`stats-metric-${m.key}`}
              onPress={() => setMetric(m.key)}
              style={[styles.sortBtn, styles.metricBtn, metric === m.key && { backgroundColor: c.a1 }]}
            >
              <Text style={[styles.sortText, { color: metric === m.key ? c.onAccent : c.textMuted }]}>{m.button}</Text>
            </Pressable>
          ))}
        </View>
        <View style={[styles.sort, styles.metricSwitch, { backgroundColor: c.surface2 }]}>
          {CHART_RANGES.map((r) => (
            <Pressable hitSlop={HIT_SLOP_Y}
              key={r.key}
              accessibilityRole="button"
              accessibilityState={{ selected: range.key === r.key }}
              testID={`stats-range-${r.key}`}
              onPress={() => setRange({ key: r.key, now: Date.now() })}
              style={[styles.sortBtn, styles.metricBtn, range.key === r.key && { backgroundColor: c.surface }]}
            >
              <Text style={[styles.sortText, { color: range.key === r.key ? c.a2 : c.textMuted }]}>{r.label}</Text>
            </Pressable>
          ))}
        </View>
        <StatsProgressChart
          points={chartPoints}
          label={METRICS.find((m) => m.key === metric)!.label}
          height={180}
          emptyText={series[metric].length > 0 ? "Brak sesji w wybranym okresie" : undefined}
        />
      </View>

      <View
        style={[
          styles.table,
          { backgroundColor: c.surface, borderColor: c.border, boxShadow: shadow },
        ]}
      >
        <View style={[styles.tableHead, { borderBottomColor: c.border }]}>
          <Text style={[styles.tableTitle, { color: c.textMuted }]}>Ostatnie sesje</Text>
          <View style={[styles.sort, { backgroundColor: c.surface2 }]}>
            {(["desc", "asc"] as const).map((dir) => (
              <Pressable hitSlop={HIT_SLOP_Y}
                key={dir}
                accessibilityRole="button"
                accessibilityState={{ selected: order === dir }}
                testID={`stats-order-${dir}`}
                onPress={() => setOrder(dir)}
                style={[styles.sortBtn, order === dir && { backgroundColor: c.a1 }]}
              >
                <Text style={[styles.sortText, { color: order === dir ? c.onAccent : c.textMuted }]}>
                  {dir === "desc" ? "Najnowsze" : "Najstarsze"}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        {recent.length === 0 ? (
          <Text style={[styles.none, { color: c.textMuted }]}>
            Brak historii dla tego ćwiczenia.
          </Text>
        ) : (
          recent.map((p, i) => (
            <View
              key={p.workoutId}
              testID="stats-session"
              style={[styles.session, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}
            >
              <Text style={[styles.sessionDate, { color: c.textMuted }]}>
                {fmtListDate(p.workoutDate)}
              </Text>
              <Text style={[styles.sessionSets, { color: c.text }, tabularNums]}>
                {summaries.get(p.workoutId) ?? `${formatNumber(p.maxSetWeight)} kg × ${p.repetitionsAtMaxSet}`}
              </Text>
            </View>
          ))
        )}
      </View>
      </>
      ) : (
        <Text testID="exercise-no-history" style={[styles.none, { color: c.textMuted }]}>
          Brak treningów z tym ćwiczeniem.
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  rangeRow: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, marginTop: 4 },
  rangeEdit: { fontFamily: fonts.dmSans[700] },
  flex1: { flex: 1 },
  content: { paddingHorizontal: 20, width: "100%", maxWidth: 672, alignSelf: "center" },
  header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 20 },
  back: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  headerText: { flex: 1, minWidth: 0 },
  overline: {
    fontFamily: fonts.dmSans[700],
    fontSize: 11,
    lineHeight: 16.5,
    marginBottom: 2,
  },
  title: { fontFamily: pwaBarlow[700], fontSize: 20, lineHeight: 25 },
  sectionLabel: { marginBottom: 8 },
  info: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 4, marginBottom: 16 },
  infoText: { fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 19 },
  infoDescription: { marginTop: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 16 },
  card: { width: "48.5%", flexGrow: 1, borderRadius: 16, borderWidth: 1, padding: 14 },
  cardLabel: {
    fontFamily: fonts.dmSans[700],
    fontSize: 10,
    lineHeight: 15,
    marginBottom: 4,
  },
  cardValue: { fontFamily: pwaBarlow[900], fontSize: 20, lineHeight: 25 },
  cardWide: { width: "100%" },
  chart: { marginBottom: 16 },
  metricSwitch: { marginBottom: 8 },
  metricBtn: { flex: 1, alignItems: "center", paddingVertical: 6 },
  table: { borderRadius: 16, borderWidth: 1, marginBottom: 24, overflow: "hidden" },
  tableHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  tableTitle: {
    fontFamily: fonts.dmSans[700],
    fontSize: 12,
    lineHeight: 18,
  },
  sort: { flexDirection: "row", padding: 2, borderRadius: 8 },
  sortBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  sortText: { fontFamily: fonts.dmSans[700], fontSize: 11, lineHeight: 16.5 },
  none: {
    fontFamily: fonts.dmSans[400],
    fontSize: 13,
    lineHeight: 19.5,
    textAlign: "center",
    paddingVertical: 24,
  },
  session: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  sessionDate: { fontFamily: fonts.dmSans[500], fontSize: 12, lineHeight: 18 },
  sessionSets: {
    flex: 1,
    textAlign: "right",
    fontFamily: fonts.dmSans[700],
    fontSize: 13,
    lineHeight: 19.5,
  },
});
