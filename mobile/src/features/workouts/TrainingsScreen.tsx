import { FlashList } from "@shopify/flash-list";
import { useIsFocused, useRouter } from "expo-router";
import { memo, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  exercisesWord,
  fmtListDate,
  fmtListDuration,
  loggedSetsWord,
  setsWord,
} from "@/domain/formatters";
import type { Workout } from "@/domain/types";
import { cardShape, fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { EmptyState, Icon, PulseDot, useBarClearance } from "@/ui";
import { EMPTY_HISTORY_FILTER, filterHistory, historyOptions } from "@/domain/historyFilter";
import { useDb } from "@/providers";
import { HistoryFilters } from "./HistoryFilters";
import { usePlansForNewWorkout, useTrainings } from "./queries";
import { HIT_SLOP } from "@/ui/touch";

const setsOf = (w: Workout) => w.items.reduce((sum, i) => sum + i.sets.length, 0);

const WorkoutCard = memo(function WorkoutCard({
  workout,
  onPress,
}: {
  workout: Workout;
  onPress: (id: string) => void;
}) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const duration = fmtListDuration(workout.durationSeconds);
  return (
    <Pressable
      accessibilityRole="button"
      testID={`workout-card-${workout.id}`}
      onPress={() => onPress(workout.id)}
      style={({ pressed }) => [
        styles.card,
        cardShape(theme),
        {
          backgroundColor: c.surface,
          borderColor: c.border,
          transform: [{ scale: pressed ? 0.99 : 1 }],
        },
      ]}
    >
      <View style={styles.cardMain}>
        <View style={styles.nameRow}>
          <Text numberOfLines={1} style={[styles.cardName, display(700, true), { color: c.text }]}>
            {workout.workoutName || "Trening"}
          </Text>
          {duration ? (
            <Text
              style={[
                styles.duration,
                { backgroundColor: c.surface2, color: c.textSub },
                tabularNums,
              ]}
            >
              {duration}
            </Text>
          ) : null}
        </View>
        <View style={styles.metaRow}>
          <Text style={[styles.meta, { color: c.textMuted }]}>
            {fmtListDate(workout.workoutDate)}
          </Text>
          {workout.gymName ? (
            <>
              <Text style={[styles.meta, { color: c.textMuted }]}>•</Text>
              <Text numberOfLines={1} style={[styles.meta, styles.shrink, { color: c.textMuted }]}>
                {workout.gymName}
              </Text>
            </>
          ) : null}
        </View>
      </View>
      <View style={styles.counts}>
        <View style={styles.countsText}>
          <Text style={[tabularNums, styles.exCount, display(800), { color: c.text }]}>
            {workout.items.length} <Text style={[styles.exUnit, { color: c.textMuted }]}>ćw.</Text>
          </Text>
          <Text style={[styles.setCount, { color: c.textSub }, tabularNums]}>
            {setsOf(workout)} {setsWord(setsOf(workout))}
          </Text>
        </View>
        <View style={[styles.chevron, { backgroundColor: c.surface2 }]}>
          <Icon name="chevronRight" size={14} strokeWidth={2.5} color={c.textMuted} />
        </View>
      </View>
    </Pressable>
  );
});

/** The workout in progress: a prominent card that goes back to it (Start and Treningi). */
export function ActiveCard({ workout, onPress }: { workout: Workout; onPress: (id: string) => void }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const n = workout.items.length;
  return (
    <Pressable
      accessibilityRole="button"
      testID={`draft-card-${workout.id}`}
      onPress={() => onPress(workout.id)}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: c.activeBg,
          borderColor: c.activeBorder,
          borderWidth: 1,
          transform: [{ scale: pressed ? 0.99 : 1 }],
        },
      ]}
    >
      <View style={styles.cardMain}>
        <Text numberOfLines={1} style={[styles.activeName, display(700, true), { color: c.text }]}>
          {workout.workoutName || "Aktywny trening"}
        </Text>
        <Text style={[styles.activeMeta, { color: c.textSub }, tabularNums]}>
          {n} {exercisesWord(n)} · {setsOf(workout)} {loggedSetsWord(setsOf(workout))}
        </Text>
      </View>
      <View style={[styles.back, { backgroundColor: c.activeBorder }]}>
        <Text style={styles.backLabel}>Wróć</Text>
        <Icon name="chevronRight" size={12} strokeWidth={3} color="#000000" />
      </View>
    </Pressable>
  );
}

/** Treningi tab: in-progress drafts and the history with the sort toggle (PWA TrainingsScreen); the summary card is on Start (ADR 056). */
export function TrainingsScreen() {
  const { theme, display } = useTheme();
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

  const header = (
    <View>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[styles.title, display(800, true), { color: c.text }]}>
          Historia
        </Text>
      </View>

      {drafts.length > 0 ? (
        <View style={styles.drafts}>
          <View style={styles.draftsHeader}>
            <PulseDot color="#fbbf24" />
            <Text style={[styles.draftsLabel, { color: c.textSub }]}>Trening w toku</Text>
          </View>
          <View style={styles.list}>
            {drafts.map((w) => (
              <ActiveCard key={w.id} workout={w} onPress={open} />
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.historyHeader}>
        <View style={styles.historyTitle}>
          <Text style={[styles.historyLabel, { color: c.textMuted }]}>Historia sesji</Text>
          <Text
            style={[styles.count, { backgroundColor: c.surface2, color: c.textSub }, tabularNums]}
          >
            {completed.length}
          </Text>
        </View>
        {completed.length > 1 ? (
          <Pressable hitSlop={HIT_SLOP}
            accessibilityRole="button"
            testID="sort-toggle"
            onPress={() => setDesc((v) => !v)}
            style={styles.sort}
          >
            <Text style={[styles.sortLabel, { color: c.textSub }]}>
              {desc ? "Od najnowszych" : "Od najstarszych"}
            </Text>
            <View style={{ transform: [{ rotate: desc ? "0deg" : "180deg" }] }}>
              <Icon name="chevronDown" size={11} strokeWidth={2.5} color={c.textSub} />
            </View>
          </Pressable>
        ) : null}
      </View>
      {allCompleted > 0 ? <HistoryFilters filter={filter} onChange={setFilter} options={options} /> : null}
    </View>
  );

  return (
    <FlashList
      contentContainerStyle={{
        paddingTop: insets.top + 24,
        paddingHorizontal: 20,
        paddingBottom: clearance,
      }}
      data={completed}
      keyExtractor={(w) => w.id}
      renderItem={({ item }) => <WorkoutCard workout={item} onPress={open} />}
      ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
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
  header: { marginBottom: 16 },
  noMatch: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20, textAlign: "center", marginBottom: 8 },
  noMatchClear: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 18, textAlign: "center" },
title: { fontFamily: pwaBarlow[800], fontSize: 30, lineHeight: 34, letterSpacing: -0.75 },
  tag: {
    fontFamily: fonts.dmSans[700],
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: "hidden",
  },
  drafts: { marginBottom: 24 },
  draftsHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  draftsLabel: {
    fontFamily: fonts.dmSans[700],
    fontSize: 12,
    lineHeight: 18,
  },
  list: { gap: 10 },
  historyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  historyTitle: { flexDirection: "row", alignItems: "center", gap: 8 },
  historyLabel: {
    fontFamily: fonts.dmSans[700],
    fontSize: 12,
    lineHeight: 18,
  },
  count: {
    fontFamily: fonts.dmSans[700],
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: "hidden",
  },
  sort: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  sortLabel: { fontFamily: fonts.dmSans[600], fontSize: 12, lineHeight: 18 },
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
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  cardName: {
    flexShrink: 1,
    fontFamily: pwaBarlow[700],
    fontSize: 15,
    lineHeight: 22.5,
    letterSpacing: -0.15,
  },
  duration: {
    fontFamily: fonts.dmSans[500],
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: "hidden",
  },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  meta: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  shrink: { flexShrink: 1 },
  counts: { flexDirection: "row", alignItems: "center", gap: 12, flexShrink: 0 },
  countsText: { alignItems: "flex-end" },
  exCount: { fontFamily: pwaBarlow[800], fontSize: 15, lineHeight: 22.5 },
  exUnit: { fontFamily: fonts.dmSans[400], fontSize: 12 },
  setCount: { fontFamily: fonts.dmSans[500], fontSize: 12, lineHeight: 18 },
  chevron: {
    width: 32,
    height: 32,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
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
  backLabel: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, color: "#000000" },
});
