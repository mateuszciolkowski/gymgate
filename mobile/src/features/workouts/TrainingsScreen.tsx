import { FlashList } from "@shopify/flash-list";
import { useIsFocused, useRouter } from "expo-router";
import { memo, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  exercisesWord,
  fmtListDuration,
  loggedSetsWord,
  setsWord,
  workoutsWord,
} from "@/domain/formatters";
import type { Workout } from "@/domain/types";
import { groupedRow, fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { EmptyState, Icon, PulseDot, useBarClearance } from "@/ui";
import { EMPTY_HISTORY_FILTER, filterHistory, historyMonths, historyOptions } from "@/domain/historyFilter";
import { useDb } from "@/providers";
import { HistoryFilters } from "./HistoryFilters";
import { usePlansForNewWorkout, useTrainings } from "./queries";

const setsOf = (w: Workout) => w.items.reduce((sum, i) => sum + i.sets.length, 0);

type Row =
  | { key: string; label: string; count: number }
  | { key: string; workout: Workout; day: number; weekday: string; first: boolean; last: boolean };

/** One workout of a month's card; the first and the last row round its corners, so a long month still recycles its rows. */
const WorkoutRow = memo(function WorkoutRow({ row, onPress }: { row: Extract<Row, { workout: Workout }>; onPress: (id: string) => void }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const { workout, first, last } = row;
  const duration = fmtListDuration(workout.durationSeconds);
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
      <View style={styles.day}>
        <Text style={[styles.dayNumber, tabularNums, display(700), { color: c.text }]}>{row.day}</Text>
        <Text style={[styles.weekday, { color: c.textMuted }]}>{row.weekday}</Text>
      </View>
      <View style={styles.workoutMain}>
        <Text numberOfLines={1} style={[styles.workoutName, display(700, true), { color: c.text }]}>
          {workout.workoutName || "Trening"}
        </Text>
        <Text numberOfLines={1} style={[styles.workoutMeta, tabularNums, { color: c.textMuted }]}>
          {n} {exercisesWord(n)} · {sets} {setsWord(sets)}
        </Text>
        {/* A line of its own: at the end of the counts a gym's name was cut off (ADR 084). */}
        {workout.gymName ? (
          <Text testID="workout-gym" accessibilityLabel={`Siłownia: ${workout.gymName}`} numberOfLines={1} style={[styles.workoutMeta, { color: c.textSub }]}>
            {workout.gymName}
          </Text>
        ) : null}
      </View>
      {duration ? <Text style={[styles.duration, tabularNums, { color: c.textSub }]}>{duration}</Text> : null}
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
  const { workouts } = useTrainings(useIsFocused());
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

  const rows = useMemo<Row[]>(
    () =>
      historyMonths(completed).flatMap((m): Row[] => [
        { key: m.key, label: m.label, count: m.rows.length },
        ...m.rows.map((r, i) => ({ key: r.workout.id, ...r, first: i === 0, last: i === m.rows.length - 1 })),
      ]),
    [completed],
  );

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
        <HistoryFilters filter={filter} onChange={setFilter} options={options} found={completed.length}>
          {completed.length > 1 ? (
            <Pressable accessibilityRole="button" testID="sort-toggle" onPress={() => setDesc((v) => !v)} style={styles.sort}>
              <Text style={[styles.sortLabel, { color: c.textSub }]}>{desc ? "Od najnowszych" : "Od najstarszych"}</Text>
              <Icon name="sortArrows" color={c.textSub} />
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
      getItemType={(row) => ("workout" in row ? "workout" : "month")}
      renderItem={({ item, index }) =>
        "workout" in item ? (
          <WorkoutRow row={item} onPress={open} />
        ) : (
          <View style={[styles.month, index > 0 && styles.nextMonth]}>
            <Text accessibilityRole="header" style={[styles.monthLabel, { color: c.textSub }]}>{item.label}</Text>
            <Text style={[styles.monthCount, tabularNums, { color: c.textMuted }]}>{item.count} {workoutsWord(item.count)}</Text>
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
  sort: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 8 },
  sortLabel: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  month: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12, marginBottom: 8 },
  nextMonth: { marginTop: 20 },
  monthLabel: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19 },
  monthCount: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19 },
  workout: { minHeight: 62, paddingVertical: 10, paddingLeft: 8, paddingRight: 12, flexDirection: "row", alignItems: "center", gap: 12 },
  day: { width: 44, alignItems: "center" },
  dayNumber: { fontFamily: pwaBarlow[700], fontSize: 18, lineHeight: 22 },
  weekday: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 16 },
  workoutMain: { flex: 1, minWidth: 0 },
  workoutName: { fontFamily: pwaBarlow[700], fontSize: 15, lineHeight: 21, letterSpacing: -0.15 },
  workoutMeta: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18 },
  duration: { flexShrink: 0, fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 18 },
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
