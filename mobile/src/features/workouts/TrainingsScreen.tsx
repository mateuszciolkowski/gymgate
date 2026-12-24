import { FlashList } from "@shopify/flash-list";
import { useIsFocused, useRouter } from "expo-router";
import { memo, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  exercisesWord,
  fmtDuration,
  loggedSetsWord,
  setsWord,
  workoutsWord,
} from "@/domain/formatters";
import type { Workout } from "@/domain/types";
import { groupedRow, fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { EmptyState, Icon, PulseDot, useBarClearance } from "@/ui";
import { EMPTY_HISTORY_FILTER, filterChips, filterHistory, historyMonths, historyOptions } from "@/domain/historyFilter";
import { recordNames, recordsLabel, workoutRecords, type WorkoutRecord } from "@/domain/workoutSummary";
import { goalHistory } from "@/features/settings/progressionStore";
import { useDb } from "@/providers";
import { HistoryFilters } from "./HistoryFilters";
import { usePlansForNewWorkout, useTrainings } from "./queries";

const setsOf = (w: Workout) => w.items.reduce((sum, i) => sum + i.sets.length, 0);

type Row =
  | { key: string; month: string; count: number }
  | { key: string; week: string; result: string | null; goalDone: boolean; gap: boolean }
  | { key: string; workout: Workout; day: number; weekday: string; records: readonly WorkoutRecord[] | undefined; first: boolean; last: boolean };

/** "Grudzień 2026 · 9 treningów" over the weeks of a month. */
function MonthTitle({ month, count }: { month: string; count: number }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  return (
    <Text accessibilityRole="header" style={[styles.monthLabel, display(700, true), { color: c.text }]}>
      {month}
      <Text style={[styles.monthCount, tabularNums, { color: c.textMuted }]}>{` · ${count} ${workoutsWord(count)}`}</Text>
    </Text>
  );
}

/** One workout of a week's card; the first and the last row round its corners, so a long list still recycles its rows. */
const WorkoutRow = memo(function WorkoutRow({ row, onPress }: { row: Extract<Row, { workout: Workout }>; onPress: (id: string) => void }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const { workout, first, last } = row;
  const duration = workout.durationSeconds ? fmtDuration(workout.durationSeconds) : "";
  const n = workout.items.length;
  const sets = setsOf(workout);
  return (
    <Pressable
      accessibilityRole="button"
      testID={`workout-card-${workout.id}`}
      onPress={() => onPress(workout.id)}
      style={({ pressed }) => [
        styles.workout,
        groupedRow(theme, first, last),
        { backgroundColor: pressed ? c.surface2 : c.surface, borderColor: c.border },
      ]}
    >
      <View style={[styles.day, { backgroundColor: c.surface2 }]}>
        <Text style={[styles.dayNumber, tabularNums, display(700), { color: c.text }]}>{row.day}</Text>
        <Text style={[styles.weekday, { color: c.textSub }]}>{row.weekday}</Text>
      </View>
      <View style={styles.workoutMain}>
        <View style={styles.nameLine}>
          <Text numberOfLines={1} style={[styles.workoutName, display(700, true), { color: c.text }]}>
            {workout.workoutName || "Trening"}
          </Text>
          {row.records ? (
            <View testID="workout-records" style={[styles.records, { backgroundColor: c.medalBg }]}>
              <Icon name="medal" color={c.medal} />
              <Text style={[styles.recordsText, tabularNums, { color: c.medal }]}>{recordsLabel(row.records.length)}</Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.workoutMeta, tabularNums, { color: c.textSub }]}>
          {n} {exercisesWord(n)} · {sets} {setsWord(sets)}{duration ? ` · ${duration}` : ""}
        </Text>
        {/* Which ones (#501); their results are in the workout. */}
        {row.records ? (
          <Text testID="workout-record-names" numberOfLines={2} style={[styles.workoutMeta, { color: c.medal }]}>
            {recordNames(row.records, workout.items)}
          </Text>
        ) : null}
        {/* A line of its own: at the end of the counts a gym's name was cut off (ADR 084). */}
        {workout.gymName ? (
          <View testID="workout-gym" accessible accessibilityLabel={`Siłownia: ${workout.gymName}`} style={styles.gym}>
            <Icon name="pin" color={c.textMuted} />
            <Text numberOfLines={1} style={[styles.workoutMeta, styles.gymName, { color: c.textMuted }]}>{workout.gymName}</Text>
          </View>
        ) : null}
      </View>
      <Icon name="chevronRight" size={14} strokeWidth={2.5} color={c.textMuted} />
    </Pressable>
  );
});

/** The workout in progress: a card that goes back to it; `compact` is the single line above the history (ADR 078). */
export function ActiveCard({ workout, onPress, compact = false }: { workout: Workout; onPress: (id: string) => void; compact?: boolean }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const n = workout.items.length;
  const { width } = useWindowDimensions();
  return (
    <Pressable
      accessibilityRole="button"
      testID={`draft-card-${workout.id}`}
      onPress={() => onPress(workout.id)}
      style={({ pressed }) => [
        styles.card,
        compact && styles.cardCompact,
        {
          backgroundColor: c.activeBg,
          borderColor: c.activeBorder,
          borderWidth: 1,
          transform: [{ scale: pressed ? 0.99 : 1 }],
        },
      ]}
    >
      {compact ? (
        <View style={styles.compactMain}>
          <PulseDot color="#fbbf24" />
          <Text numberOfLines={1} style={[styles.compactName, display(700, true), { color: c.text }]}>
            {workout.workoutName || "Aktywny trening"}
          </Text>
          <Text numberOfLines={1} style={[styles.compactMeta, { color: c.textSub }, tabularNums]}>
            {width < 390 ? "w toku" : `w toku, ${setsOf(workout)} ${setsWord(setsOf(workout))}`}
          </Text>
        </View>
      ) : (
        <View style={styles.cardMain}>
          <Text numberOfLines={1} style={[styles.activeName, display(700, true), { color: c.text }]}>
            {workout.workoutName || "Aktywny trening"}
          </Text>
          <Text style={[styles.activeMeta, { color: c.textSub }, tabularNums]}>
            {n} {exercisesWord(n)} · {setsOf(workout)} {loggedSetsWord(setsOf(workout))}
          </Text>
        </View>
      )}
      <View style={[styles.back, { backgroundColor: c.activeBorder }]}>
        <Text style={[styles.backLabel, { color: c.onActive }]}>Wróć</Text>
        <Icon name="chevronRight" size={12} strokeWidth={3} color={c.onActive} />
      </View>
    </Pressable>
  );
}

/** Treningi tab: in-progress drafts and the history with the sort toggle (PWA TrainingsScreen); the summary card is on Start (ADR 056). */
export function TrainingsScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const clearance = useBarClearance();
  const router = useRouter();
  const { workouts, goals } = useTrainings(useIsFocused());
  const [desc, setDesc] = useState(true);
  const [filter, setFilter] = useState(EMPTY_HISTORY_FILTER);
  const plans = usePlansForNewWorkout(useDb().userId);
  const options = useMemo(() => historyOptions(workouts, Object.fromEntries(plans.map((p) => [p.id, p.name]))), [workouts, plans]);
  const allCompleted = useMemo(() => workouts.filter((w) => w.status === "COMPLETED").length, [workouts]);

  const { drafts, completed } = useMemo(() => {
    const byDate = (a: Workout, b: Workout) =>
      (new Date(b.workoutDate).getTime() - new Date(a.workoutDate).getTime()) * (desc ? 1 : -1);
    return {
      drafts: workouts.filter((w) => w.status === "DRAFT").sort(byDate),
      completed: filterHistory(workouts, filter, new Date()).sort(byDate),
    };
  }, [workouts, desc, filter]);
  const open = (id: string) => router.push({ pathname: "/workout/[id]", params: { id } });

  const records = useMemo(() => workoutRecords(workouts), [workouts]);
  // A filtered list shows a part of each week, so the weeks have no goal result then.
  const filtered = filterChips(filter, options).length > 0;
  // The first month's title stands in the header, on the row with sorting and filters.
  const { first, rows } = useMemo(() => {
    const months = historyMonths(completed, new Date(), filtered ? null : { all: workouts, goals: goalHistory(goals) });
    return {
      first: months[0],
      rows: months.flatMap((m, i): Row[] => [
        ...(i > 0 ? [{ key: m.key, month: m.label, count: m.count }] : []),
        ...m.weeks.flatMap((w, j): Row[] => [
          { key: w.key, week: w.label, result: w.result, goalDone: w.goalDone, gap: j > 0 },
          ...w.rows.map((r, k) => ({ key: r.workout.id, ...r, records: records.get(r.workout.id), first: k === 0, last: k === w.rows.length - 1 })),
        ]),
      ]),
    };
  }, [completed, workouts, goals, filtered, records]);

  const header = (
    <View>
      {/* No visible title: the "Treningi | Statystyki" switch above names the screen (owner, 20.12.2026). */}
      {drafts.length > 0 ? (
        <View style={styles.drafts}>
          {drafts.map((w) => (
            <ActiveCard key={w.id} compact workout={w} onPress={open} />
          ))}
        </View>
      ) : null}
      {allCompleted > 0 ? (
        <HistoryFilters filter={filter} onChange={setFilter} options={options} found={completed.length} title={first ? <MonthTitle month={first.label} count={first.count} /> : null}>
          {completed.length > 1 ? (
            <Pressable accessibilityRole="button" accessibilityLabel={desc ? "Sortuj, teraz od najnowszych" : "Sortuj, teraz od najstarszych"} testID="sort-toggle" onPress={() => setDesc((v) => !v)} style={styles.sort}>
              <Icon name={desc ? "sortDown" : "sortUp"} color={desc ? c.textSub : c.a2} />
            </Pressable>
          ) : null}
        </HistoryFilters>
      ) : null}
    </View>
  );

  return (
    <FlashList
      contentContainerStyle={{
        paddingTop: insets.top + 24,
        paddingHorizontal: 20,
        paddingBottom: clearance,
      }}
      data={rows}
      keyExtractor={(row) => row.key}
      getItemType={(row) => ("workout" in row ? "workout" : "week" in row ? "week" : "month")}
      renderItem={({ item }) =>
        "workout" in item ? (
          <WorkoutRow row={item} onPress={open} />
        ) : "week" in item ? (
          <View testID="history-week" style={[styles.week, item.gap && styles.nextWeek]}>
            <Text accessibilityRole="header" style={[styles.weekLabel, { color: c.textSub }]}>{item.week}</Text>
            {item.result ? (
              <View style={styles.result}>
                {item.goalDone ? <Icon name="check" size={13} strokeWidth={3.2} color={c.a2} /> : null}
                <Text style={[item.goalDone ? styles.goalDone : styles.goal, tabularNums, { color: item.goalDone ? c.a2 : c.textMuted }]}>{item.result}</Text>
              </View>
            ) : null}
          </View>
        ) : (
          <View style={styles.month}>
            <MonthTitle month={item.month} count={item.count} />
          </View>
        )
      }
      ListHeaderComponent={header}
      ListEmptyComponent={
        allCompleted > 0 ? (
          <View testID="history-no-match" style={[styles.empty, { backgroundColor: c.surface, borderColor: c.borderMed }]}>
            <Text style={[styles.noMatch, { color: c.text }]}>Brak treningów dla tych filtrów</Text>
            <Pressable accessibilityRole="button" onPress={() => setFilter(EMPTY_HISTORY_FILTER)}>
              <Text style={[styles.noMatchClear, { color: c.a1 }]}>Wyczyść filtry</Text>
            </Pressable>
          </View>
        ) : (
        <View style={[styles.empty, { backgroundColor: c.surface, borderColor: c.borderMed }]}>
          <EmptyState
            title="Brak ukończonych treningów"
            description="Rozpocznij swój pierwszy trening przyciskiem „Trenuj” na dole."
            icon={<Icon name="emptyHistory" color={c.textMuted} />}
          />
        </View>
        )
      }
      showsVerticalScrollIndicator={false}
      // Re-sorting must not keep the old first card in view (it would jump the list to the other end).
      maintainVisibleContentPosition={{ disabled: true }}
    />
  );
}

const styles = StyleSheet.create({
  drafts: { marginBottom: 16, gap: 10 },
  sort: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  month: { marginTop: 24, marginBottom: 12 },
  monthLabel: { fontFamily: pwaBarlow[700], fontSize: 18, lineHeight: 24 },
  monthCount: { fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 24, textTransform: "none" },
  week: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 8, paddingHorizontal: 4 },
  nextWeek: { marginTop: 16 },
  weekLabel: { flexShrink: 1, fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  result: { flexDirection: "row", alignItems: "center", gap: 4 },
  goal: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19 },
  goalDone: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19 },
  workout: { minHeight: 68, paddingVertical: 10, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 12 },
  day: { width: 44, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  dayNumber: { fontFamily: pwaBarlow[700], fontSize: 18, lineHeight: 22 },
  weekday: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 16 },
  workoutMain: { flex: 1, minWidth: 0 },
  nameLine: { flexDirection: "row", alignItems: "center", gap: 8 },
  workoutName: { flexShrink: 1, fontFamily: pwaBarlow[700], fontSize: 16, lineHeight: 22, letterSpacing: -0.15 },
  records: { flexShrink: 0, flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 8, paddingLeft: 6, paddingRight: 8, paddingVertical: 2 },
  recordsText: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 16 },
  workoutMeta: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18 },
  gym: { flexDirection: "row", alignItems: "center", gap: 4 },
  gymName: { flexShrink: 1 },
  cardCompact: { minHeight: 52, paddingVertical: 6, paddingLeft: 16, paddingRight: 10 },
  compactMain: { flex: 1, minWidth: 0, paddingRight: 12, flexDirection: "row", alignItems: "center", gap: 10 },
  compactName: { flexShrink: 1, fontFamily: pwaBarlow[700], fontSize: 15, lineHeight: 21 },
  compactMeta: { flexShrink: 0, fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18 },
  noMatch: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20, textAlign: "center", marginBottom: 8 },
  noMatchClear: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 18, textAlign: "center" },
  empty: { borderRadius: 16, borderWidth: 1, borderStyle: "dashed", padding: 32 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardMain: { flex: 1, minWidth: 0, paddingRight: 12 },
  activeName: { fontFamily: pwaBarlow[700], fontSize: 16, lineHeight: 24, marginBottom: 4 },
  activeMeta: { fontFamily: fonts.dmSans[500], fontSize: 12, lineHeight: 18 },
  back: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  backLabel: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
});
