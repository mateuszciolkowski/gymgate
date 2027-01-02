import { noDashes } from "@/domain/plainText";
import { useRouter } from "expo-router";
import { useMemo, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CHART_RANGES, filterByRange, type ChartRange } from "@/domain/chartScale";
import { fmtDuration, plural, setsWord } from "@/domain/formatters";
import { exerciseSeconds } from "@/domain/planTime";
import {
  exerciseInsights,
  type ExerciseInsights,
  type StrengthMetric,
} from "@/domain/strengthMetrics";
import { cardShape, fonts, pwaBarlow, tabularNums, toBoxShadow, typeScale, useTheme } from "@/theme";
import { setExerciseTimed } from "@/db/repositories";
import { CardBand, guardWrite, Icon, IconButton, useBarClearance } from "@/ui";
import { EquipmentBadge } from "@/features/exercises/EquipmentBadge";
import { ExerciseMuscles, ExerciseVersions } from "./ExerciseMuscles";
import { ExercisePhotoButton } from "@/features/workouts/ExercisePhotoButton";
import { useAction, useDb } from "@/providers";
import { ExerciseGymResults } from "./ExerciseGymResults";
import { GymDropdown, GymDropdownList } from "./GymDropdown";
import { useMyMachines } from "@/features/machines/useMyMachines";
import { MachinesTab } from "./MachinesTab";
import { useExerciseHistory } from "./queries";
import { SessionHistoryCard } from "./SessionHistoryCard";
import { StatsProgressChart } from "./StatsProgressChart";
import { formatNumber } from "@/domain/numberFormat";
import { HIT_SLOP_Y } from "@/ui/touch";
import { exerciseRepRange, exerciseTargetSets, suggestsFor } from "@/domain/progression";
import { loadProgressionSettings, saveExerciseRange, saveExerciseSets, saveExerciseSuggests } from "@/features/settings/progressionStore";
import { RepRangeModal } from "@/features/settings/RepRangeModal";
import { saveStatsUnit, useStatsUnit } from "@/features/settings/weightUnitStore";
import { formatRest } from "@/domain/restTimer";
import { timeText } from "@/domain/timedSets";
import { pointsInUnit, weightText, type WeightUnit } from "@/domain/weightUnit";
import { UnitSwitch } from "@/features/workouts/UnitSwitch";

const METRICS: Array<{ key: StrengthMetric; button: string; label: string }> = [
  { key: "weight", button: "Ciężar", label: "Ciężar podnoszony w czasie" },
  { key: "e1rm", button: "1RM", label: "Szac. 1RM w czasie" },
];

/** Swipeable sections under the exercise card (#304). */
const TABS = [
  { key: "records", label: "Osiągnięcia" },
  { key: "trend", label: "Trend" },
  { key: "history", label: "Historia" },
  { key: "versions", label: "Wersje" },
] as const;
/** Only for a machine-type exercise with a machine at some gym (ADR 165). */
const MACHINES_TAB = { key: "machines", label: "Maszyny" } as const;

const pct = (v: number | null) => (v === null ? "brak" : `${v > 0 ? "+" : ""}${formatNumber(v)}%`);
const daysAgo = (d: number) => (d === 0 ? "dziś" : d === 1 ? "wczoraj" : `${d} dni temu`);
/** Record set of a bodyweight exercise (ADR 039): "+10 kg × 8" with an added load, "8 powt." without. */
const bodyweightRecordText = (r: { weight: number; reps: number } | null, unit: WeightUnit): string =>
  !r ? "brak" : r.weight > 0 ? `+${weightText(r.weight, unit)} × ${r.reps}` : `${r.reps} powt.`;

/** Trend tiles (same labels and texts as the PWA's StatsExerciseDetailScreen). */
function insightCards(i: ExerciseInsights, what: "1RM" | "Czas" = "1RM") {
  return [
    { id: "change4w", label: `${what} · 4 tyg.`, value: pct(i.e1rmChange4w) },
    { id: "change12w", label: `${what} · 12 tyg.`, value: pct(i.e1rmChange12w) },
    {
      id: "since-record",
      label: "Od rekordu",
      value:
        i.sessionsSinceRecord === null
          ? "brak"
          : `${i.sessionsSinceRecord} ${plural(i.sessionsSinceRecord, "trening", "treningi", "treningów")}`,
    },
    { id: "per-week", label: "Częstość", value: `${formatNumber(i.perWeek4w)}× / tydz.` },
    {
      id: "last",
      label: "Ostatni raz",
      value: i.daysSinceLast === null ? "brak" : daysAgo(i.daysSinceLast),
      wide: true,
    },
  ];
}

/**
 * Exercise screen (PWA StatsExerciseDetailScreen), opened from Ćwiczenia and Statystyki: a card with photo, name, equipment,
 * description, "Twoje ustawienia treningowe" with "Zmień" over tiles "Serie" / "Powtórzenia" / "Rodzaj" (both open the edit window), main/secondary muscles, then swipeable sections "Osiągnięcia" | "Trend" | "Historia" | "Wersje"
 * (+ "Maszyny" for a machine-type exercise done on 2+ machines; Trend then converted to the usual machine) (#304); "Edytuj" for the author or an admin.
 */
export function StatsExerciseScreen({ exerciseId }: { exerciseId: string }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  // One unit for every weight here (ADR 086); the calculations stay in kg.
  const unit = useStatsUnit();
  const insets = useSafeAreaInsets();
  const clearance = useBarClearance();
  const router = useRouter();
  // Gym filter (#304): null = "Wszystkie"; a gym narrows the chart, records and history to the sessions there.
  const [pickedGym, setPickedGym] = useState<string | null>(null);
  const { stat, times, exercise, habit, name, isAdmin, rows, sessionGyms, series, trend, unknown, skipped, machinesAll, gym, gymKeys, gymNames, machineNames, gymResults, e1rm, bodyweight } =
    useExerciseHistory(exerciseId, pickedGym, unit);
  // The "Maszyny" tab compares every machine whatever the gym filter says.
  const mine = useMyMachines();
  const machines = useMemo(() => mine?.machines.filter((m) => m.exercises.some((e) => e.id === exerciseId)) ?? [], [mine, exerciseId]);
  const tabs = machines.length > 0 ? [...TABS, MACHINES_TAB] : TABS;
  const { userId } = useDb();
  const act = useAction();
  const canEdit = !!exercise && (isAdmin || exercise.creatorUserId === userId);
  const hasHistory = series.weight.length > 0 || !!times;
  const [gymOpen, setGymOpen] = useState(false);
  const [metric, setMetric] = useState<StrengthMetric>("weight");
  const [range, setRange] = useState<{ key: ChartRange; now: number }>(() => ({
    key: "ALL",
    now: Date.now(),
  }));
  const chartPoints = useMemo(
    () => {
      const points = filterByRange(trend[metric], range.key, range.now);
      return times ? points : pointsInUnit(points, unit);
    },
    [trend, metric, range, unit, times],
  );
  const chartUnknown = useMemo(
    () => pointsInUnit(filterByRange(unknown[metric], range.key, range.now), unit),
    [unknown, metric, range, unit],
  );
  const [progression, setProgression] = useState(loadProgressionSettings);
  const [editRange, setEditRange] = useState(false);
  const repRange = exercise ? exerciseRepRange(exercise, progression, habit) : null;
  // Planned working sets (#304): shown with the range and edited in the same window.
  const targetSets = exercise ? exerciseTargetSets(exercise.id, progression) : null;
  const { width: windowWidth } = useWindowDimensions();
  /** The gym filter goes under the tabs: always with five of them, and with four on a phone, where one row cut their names. */
  const filterBelow = tabs.length > TABS.length || (gymKeys.length > 1 && windowWidth < 640);
  // Measured on layout; until then the content width (screen minus padding, capped like `content`).
  const [pageWidth, setPageWidth] = useState(() => Math.min(windowWidth, 672) - 40);
  const [tab, setTab] = useState(0);
  const pager = useRef<ScrollViewInstance>(null);
  // The pager takes the active page's height, so a short page leaves no empty space under it.
  const [pageHeights, setPageHeights] = useState<number[]>([]);
  const showTab = (i: number) => {
    setTab(i);
    pager.current?.scrollTo({ x: i * pageWidth, animated: true });
  };
  // Converted like the chart (#304); "Ostatni raz" counts every session, also one on a machine without a ratio.
  const insights = useMemo(() => {
    const now = new Date();
    if (times) return insightCards(exerciseInsights(times.points, now), "Czas");
    return insightCards({ ...exerciseInsights(trend.e1rm, now), daysSinceLast: exerciseInsights(series.weight, now).daysSinceLast });
  }, [series, trend, times]);

  const cards = times ? [
    { label: "Najdłuższy czas", value: timeText(times.best, unit), hi: true },
    { label: "Treningi", value: String(times.workouts) },
    { label: "Ostatnio", value: timeText(times.last, unit), wide: true },
  ] : [
    bodyweight
      ? { label: "Rekord", value: bodyweightRecordText(bodyweight.record, unit), hi: true }
      : { label: "Maks. ciężar", value: weightText(stat?.maxWeight ?? 0, unit), hi: true },
    { label: "Szac. 1RM", value: bodyweight?.empty ? "brak" : weightText(e1rm, unit) },
    { label: "Powt. w rekordzie", value: String((bodyweight ? bodyweight.record?.reps : stat?.maxWeightReps) ?? 0) },
    { label: "Treningi", value: String(stat?.totalWorkouts ?? 0) },
    {
      label: "Ostatnio",
      value: `${weightText(stat?.lastWeight ?? 0, unit)} × ${stat?.lastReps ?? 0}`,
      wide: true,
    },
  ];

  const noHistory = (testID?: string) => (
    <Text testID={testID} style={[styles.none, { color: c.textMuted }]}>
      Dodaj to ćwiczenie do treningu, a zobaczysz tu rekord i wykres.
    </Text>
  );
  const pages = [
    <>
    {hasHistory ? (
      <View style={styles.grid}>
        {cards.map((card) => (
          <View
            key={card.label}
            style={[
              styles.card,
              card.wide && styles.cardWide,
              cardShape(theme),
              { backgroundColor: c.surface, borderColor: c.border },
            ]}
          >
            <Text style={[styles.cardLabel, { color: c.textMuted }]}>{card.label}</Text>
            <Text style={[styles.cardValue, display(900), { color: card.hi ? c.a2 : c.text }, tabularNums]}>
              {card.value}
            </Text>
          </View>
        ))}
        {times ? null : bodyweight?.empty ? (
          <Pressable
            hitSlop={HIT_SLOP_Y}
            accessibilityRole="button"
            testID="e1rm-body-weight-hint"
            onPress={() => router.push("/weight")}
            style={styles.cardWide}
          >
            <Text style={[styles.note, { color: c.a2 }]}>Dodaj wagę ciała, żeby liczyć 1RM</Text>
          </Pressable>
        ) : bodyweight?.latest?.stale ? (
          <Text testID="e1rm-body-weight-stale" style={[styles.note, styles.cardWide, { color: c.textMuted }]}>
            1RM liczone z wagi sprzed {bodyweight.latest.gapDays} dni
          </Text>
        ) : null}
      </View>
    ) : (
      noHistory("exercise-no-history")
    )}
    {!times && gymResults.length > 0 ? <ExerciseGymResults results={gymResults} gymNames={gymNames} machineNames={machineNames} /> : null}
    </>,
    hasHistory ? (
      <>
        <View style={styles.grid}>
          {insights.map((card) => (
            <View
              key={card.id}
              testID={`insight-${card.id}`}
              style={[
                styles.card,
                card.wide && styles.cardWide,
                cardShape(theme),
                { backgroundColor: c.surface, borderColor: c.border },
              ]}
            >
              <Text style={[styles.cardLabel, { color: c.textMuted }]}>{card.label}</Text>
              <Text style={[styles.cardValue, display(900), { color: c.text }, tabularNums]}>{card.value}</Text>
            </View>
          ))}
        </View>

        <View style={styles.chart}>
          {times ? null : <View style={styles.metricRow}>
            <View style={[styles.sort, styles.metrics, { backgroundColor: c.surface2 }]}>
              {METRICS.map((m) => (
                <Pressable
                  hitSlop={HIT_SLOP_Y}
                  key={m.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: metric === m.key }}
                  testID={`stats-metric-${m.key}`}
                  onPress={() => setMetric(m.key)}
                  style={[
                    styles.sortBtn,
                    styles.metricBtn,
                    metric === m.key && { backgroundColor: c.a1 },
                  ]}
                >
                  <Text
                    style={[styles.sortText, { color: metric === m.key ? c.onAccent : c.textMuted }]}
                  >
                    {m.button}
                  </Text>
                </Pressable>
              ))}
            </View>
            <UnitSwitch unit={unit} onChange={saveStatsUnit} label="Jednostka statystyk" testID="stats-unit" />
          </View>}
          <View style={[styles.sort, styles.metricSwitch, { backgroundColor: c.surface2 }]}>
            {CHART_RANGES.map((r) => (
              <Pressable
                hitSlop={HIT_SLOP_Y}
                key={r.key}
                accessibilityRole="button"
                accessibilityState={{ selected: range.key === r.key }}
                testID={`stats-range-${r.key}`}
                onPress={() => setRange({ key: r.key, now: Date.now() })}
                style={[
                  styles.sortBtn,
                  styles.metricBtn,
                  range.key === r.key && { backgroundColor: c.surface },
                ]}
              >
                <Text
                  style={[styles.sortText, { color: range.key === r.key ? c.a2 : c.textMuted }]}
                >
                  {r.label}
                </Text>
              </Pressable>
            ))}
          </View>
          <StatsProgressChart
            points={chartPoints}
            unknown={chartUnknown}
            label={times ? "Najdłuższy czas na treningu" : METRICS.find((m) => m.key === metric)!.label}
            formatter={times && formatRest}
            height={180}
            ySuffix={` ${unit}`}
            emptyText={trend[metric].length + unknown[metric].length > 0 ? "Brak treningów w tym okresie" : undefined}
          />
          {unknown.weight.length > 0 ? (
            <Text testID="trend-unknown" style={[styles.note, { color: c.textMuted }]}>
              Puste kropki: {unknown.weight.length} {plural(unknown.weight.length, "trening", "treningi", "treningów")} na maszynie, której ciężarów nie umiemy jeszcze porównać z resztą (zobacz Maszyny).
            </Text>
          ) : null}
          {skipped > 0 ? (
            <Text testID="trend-skipped" style={[styles.note, { color: c.textMuted }]}>
              {skipped} {plural(skipped, "trening", "treningi", "treningów")} pominięto: ćwiczenie na kilku maszynach w jednym treningu.
            </Text>
          ) : null}
        </View>
      </>
    ) : (
      noHistory()
    ),
    hasHistory ? (
      <SessionHistoryCard rows={rows} exerciseId={exerciseId} gymOf={(id) => sessionGyms[id] ?? null} />
    ) : (
      noHistory()
    ),
    <ExerciseVersions key="versions" exercise={exercise} />,
    ...(machines.length > 0 ? [<MachinesTab key="machines" exerciseId={exerciseId} machines={machines} compared={machinesAll} gymNames={gymNames} />] : []),
  ];

  return (
    <>
      <ScrollView
        style={{ backgroundColor: c.bg }}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 24, paddingBottom: clearance },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <IconButton label="Wróć" testID="stats-back" onPress={() => router.back()}>
            <Icon name="chevronLeft" size={18} strokeWidth={2} color={c.text} />
          </IconButton>
          <View style={styles.headerText}>
            {exercise ? null : (
              <Text
                accessibilityRole="header"
                numberOfLines={2}
                style={[styles.title, display(700, true), { color: c.text }]}
              >
                {name ?? "Szczegóły ćwiczenia"}
              </Text>
            )}
          </View>
          {canEdit ? (
            <IconButton
              label="Edytuj ćwiczenie"
              testID="exercise-open-edit"
              onPress={() =>
                router.push({ pathname: "/exercise-edit", params: { id: exerciseId } })
              }
            >
              <Icon name="pencil" size={15} strokeWidth={1.8} color={c.text} />
            </IconButton>
          ) : null}
        </View>

        {exercise ? (
          <View
            style={[
              styles.info,
              cardShape(theme),
              { backgroundColor: c.surface, borderColor: c.border },
            ]}
          >
            <CardBand />
            <View style={styles.hero}>
              {exercise.photos?.length ? (
                <ExercisePhotoButton
                  photos={exercise.photos}
                  exerciseName={exercise.name}
                  thumbnail
                  size={64}
                />
              ) : (
                <View
                  testID="exercise-photo-placeholder"
                  style={[
                    styles.photoPlaceholder,
                    { backgroundColor: c.surface2, borderColor: c.border },
                  ]}
                >
                  <Icon name="photo" size={22} color={c.textMuted} />
                </View>
              )}
              <View style={styles.heroText}>
                <Text accessibilityRole="header" style={[styles.heroName, display(700, true), { color: c.text }]}>
                  {exercise.name}
                </Text>
                <EquipmentBadge equipment={exercise.equipment} testID="exercise-equipment" />
                {targetSets ? (
                  <Text testID="exercise-time" style={[styles.infoText, { color: c.textMuted }, tabularNums]}>
                    {`ok. ${fmtDuration(exerciseSeconds(exercise, progression))} · ${targetSets.sets} ${setsWord(targetSets.sets)}`}
                  </Text>
                ) : null}
                {exercise.description ? (
                  <Text testID="exercise-description" style={[styles.infoText, { color: c.textSub }]}>
                    {noDashes(exercise.description)}
                  </Text>
                ) : null}
              </View>
            </View>
            {repRange && targetSets ? (
              <>
                <View style={styles.planHead}>
                  <Text style={[styles.tileLabel, { color: c.textSub }]}>Twoje ustawienia treningowe</Text>
                  <Pressable
                    testID="exercise-rep-range-edit"
                    hitSlop={HIT_SLOP_Y}
                    accessibilityRole="button"
                    accessibilityLabel="Zmień serie i powtórzenia"
                    onPress={() => setEditRange(true)}
                    style={styles.planEdit}
                  >
                    <Icon name="pencil" size={13} strokeWidth={2} color={c.a2} />
                    <Text style={[styles.tileLabel, { color: c.a2 }]}>Zmień</Text>
                  </Pressable>
                </View>
                <Pressable
                  testID="exercise-rep-range"
                  accessibilityRole="button"
                  accessibilityLabel={exercise?.timed ? `Serie i czas: ${targetSets.sets}, zmień` : `Serie i powtórzenia: ${targetSets.sets} × ${repRange.repMin}-${repRange.repMax}, zmień`}
                  onPress={() => setEditRange(true)}
                  style={styles.tiles}
                >
                  {[
                    { id: "sets", label: "Serie", value: String(targetSets.sets), own: targetSets.custom },
                    exercise?.timed
                      ? { id: "reps", label: "Zapisujesz", value: "Czas", own: false }
                      : { id: "reps", label: "Powtórzenia", value: `${repRange.repMin}-${repRange.repMax}`, own: repRange.custom },
                    { id: "kind", label: "Rodzaj", value: repRange.compound ? "Wielostawowe" : "Izolowane", own: false },
                  ].map((t, i) => (
                    // Theme tile tokens (ADR 032): tiles[0] = Serie, [1] = Powtórzenia, [2] = Rodzaj.
                    <View
                      key={t.id}
                      testID={`exercise-tile-${t.id}`}
                      style={[
                        styles.tile,
                        { backgroundColor: theme.tiles[i].bg, borderColor: c.border, borderRadius: theme.radii.tile },
                        theme.tileShape.disc && { aspectRatio: 1, borderWidth: 0, boxShadow: toBoxShadow(theme.tileShape.ring) },
                      ]}
                    >
                      <Text numberOfLines={1} style={[styles.tileLabel, { color: theme.tiles[i].label }]}>
                        {t.label}
                      </Text>
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        style={[styles.tileValue, display(700), t.id === "kind" && styles.tileValueText, t.id === "kind" && theme.tileShape.disc && styles.tileValueDisc, { color: theme.tiles[i].fg }, tabularNums]}
                      >
                        {t.value}
                      </Text>
                      {t.own ? (
                        <Text numberOfLines={1} style={[styles.tileOwn, { color: theme.tiles[i].own }]}>
                          Własne
                        </Text>
                      ) : null}
                    </View>
                  ))}
                </Pressable>
              </>
            ) : null}
            <ExerciseMuscles exercise={exercise} />
          </View>
        ) : null}

        <View style={[styles.tabsRow, filterBelow && styles.tabsColumn]}>
        <View
          accessibilityRole="tablist"
          testID={`exercise-tabs-${theme.tabs}`}
          style={[
            styles.sort,
            styles.tabs,
            filterBelow && styles.tabsWide,
            theme.tabs === "pill" ? { backgroundColor: c.surface2 } : theme.tabs === "boxed" ? styles.tabsBoxed : styles.tabsUnderline,
          ]}
        >
          {tabs.map((t, i) => {
            const on = tab === i;
            // Tabs style (crazy themes): today's pill, an accent underline, or outlined boxes.
            const look =
              theme.tabs === "underline"
                ? { borderBottomWidth: 2, borderRadius: 0, borderColor: on ? c.a1 : "transparent" }
                : theme.tabs === "boxed"
                  ? { borderWidth: 1, borderRadius: theme.radii.sm, borderColor: on ? c.a1 : c.borderMed, backgroundColor: on ? c.a1 : "transparent" }
                  : on && { backgroundColor: c.a1 };
            const color = theme.tabs === "underline" ? (on ? c.a2 : c.textSub) : on ? c.onAccent : c.textMuted;
            return (
              <Pressable
                hitSlop={HIT_SLOP_Y}
                key={t.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                testID={`exercise-tab-${t.key}`}
                onPress={() => showTab(i)}
                style={[styles.sortBtn, styles.metricBtn, look]}
              >
                <Text style={[styles.sortText, { color }]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
          {gymKeys.length > 1 ? <GymDropdown gyms={gymKeys} names={gymNames} selected={gym} open={gymOpen} onToggle={() => setGymOpen((o) => !o)} wide={filterBelow} /> : null}
        </View>
        {gymKeys.length > 1 && gymOpen ? (
          <GymDropdownList
            gyms={gymKeys}
            names={gymNames}
            selected={gym}
            onSelect={(g) => {
              setPickedGym(g);
              setGymOpen(false);
            }}
          />
        ) : null}
        <View onLayout={(e) => setPageWidth(e.nativeEvent.layout.width)}>
          <ScrollView
            ref={pager}
            testID="exercise-pager"
            horizontal
            pagingEnabled
            nestedScrollEnabled
            style={pageHeights[tab] ? { height: pageHeights[tab] } : undefined}
            contentContainerStyle={{ alignItems: "flex-start" }}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) =>
              setTab(Math.round(e.nativeEvent.contentOffset.x / pageWidth))
            }
          >
            {pages.map((page, i) => (
              <View
                key={tabs[i]!.key}
                testID={`exercise-page-${tabs[i]!.key}`}
                style={{ width: pageWidth }}
                onLayout={(e) => {
                  const h = e.nativeEvent.layout.height;
                  setPageHeights((prev) => (prev[i] === h ? prev : Object.assign([...prev], { [i]: h })));
                }}
              >
                {page}
              </View>
            ))}
          </ScrollView>
        </View>
      </ScrollView>
      {editRange && exercise && repRange && targetSets ? (
        <RepRangeModal
          initial={repRange}
          fallback={exerciseRepRange(exercise, { ...progression, ranges: {} }, habit)}
          initialSets={targetSets.sets}
          defaultSets={progression.defaultSets}
          suggests={progression.enabled ? suggestsFor(exercise.id, progression) : null}
          timed={exercise.timed}
          onSetTimed={(timed) => guardWrite(() => act((ctx) => setExerciseTimed(ctx, exercise.id, timed)))}
          onClose={() => setEditRange(false)}
          onSave={(next, sets, suggests) => {
            saveExerciseSuggests(exercise.id, suggests);
            saveExerciseRange(exercise.id, next);
            saveExerciseSets(exercise.id, sets);
            setProgression(loadProgressionSettings());
            setEditRange(false);
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  planHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8 },
  planEdit: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 32 },
  tiles: { flexDirection: "row", alignItems: "stretch", gap: 8 },
  tile: { flex: 1, minWidth: 0, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 6, alignItems: "center", justifyContent: "center" },
  tileLabel: { fontFamily: fonts.dmSans[700], fontSize: typeScale.label, lineHeight: 16 },
  tileValue: { fontFamily: pwaBarlow[700], fontSize: 20, lineHeight: 25 },
  // Same line height as the numbers so the tiles stay level; smaller so "Wielostawowe" fits.
  tileValueText: { fontSize: typeScale.value },
  // A word inside a round plate: smaller so it fits the circle.
  tileValueDisc: { fontSize: 13, lineHeight: 25 },
  tileOwn: { fontFamily: fonts.dmSans[600], fontSize: typeScale.label, lineHeight: 15 },
  hero: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  heroText: { flex: 1, minWidth: 0, gap: 4 },
  heroName: { fontFamily: pwaBarlow[700], fontSize: 22, lineHeight: 27 },
  photoPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  tabs: { flex: 1, minWidth: 0 },
  // stretch: the gym filter takes the tab strip's height (#400)
  tabsColumn: { flexDirection: "column", alignItems: "flex-end" },
  tabsWide: { flexGrow: 0, flexShrink: 0, flexBasis: "auto", alignSelf: "stretch" },
  tabsRow: { flexDirection: "row", alignItems: "stretch", gap: 8, marginBottom: 16 },
  tabsBoxed: { padding: 0, gap: 6 },
  tabsUnderline: { padding: 0, borderRadius: 0 },
  content: { paddingHorizontal: 20, width: "100%", maxWidth: 672, alignSelf: "center" },
  header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 20 },
  headerText: { flex: 1, minWidth: 0 },
  title: { fontFamily: pwaBarlow[700], fontSize: 20, lineHeight: 25 },
  info: { padding: 14, gap: 4, marginBottom: 16 },
  infoText: { fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 19 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 16 },
  card: { width: "48.5%", flexGrow: 1, padding: 14 },
  cardLabel: {
    fontFamily: fonts.dmSans[700],
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 4,
  },
  cardValue: { fontFamily: pwaBarlow[900], fontSize: 20, lineHeight: 25 },
  cardWide: { width: "100%" },
  chart: { marginBottom: 16 },
  note: { fontFamily: fonts.dmSans[500], fontSize: 12, lineHeight: 18, textAlign: "center", marginTop: 8 },
  metricSwitch: { marginBottom: 8 },
  metricRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  metrics: { flex: 1 },
  metricBtn: { flex: 1, alignItems: "center", paddingVertical: 6 },
  sort: { flexDirection: "row", padding: 2, borderRadius: 8 },
  sortBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  sortText: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  none: {
    fontFamily: fonts.dmSans[400],
    fontSize: 13,
    lineHeight: 19.5,
    textAlign: "center",
    paddingVertical: 24,
  },
});
