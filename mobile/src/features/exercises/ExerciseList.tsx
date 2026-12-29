import { useIsFocused } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Keyboard, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { listWorkouts, loadCompletedForStats, type ExerciseRow } from "@/db/repositories";
import type { Db } from "@/db/types";
import { doneExercises, filterExercises, lastWorkoutLabel, lastWorkoutPicks, splitRecent } from "@/domain/exerciseFilter";
import { allExerciseStats, type ExerciseStatsResult } from "@/domain/stats";
import { shownTimes, timedStats } from "@/domain/timedSets";
import { similarExercises } from "@/domain/muscles";
import { useExercises } from "@/features/workouts/queries";
import { useDb, useDbQuery } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { Button, SearchField, tourTarget, useBarClearance } from "@/ui";
import { Card, ExerciseLine, Pill } from "./ExerciseCard";
import { MusclePickerModal, muscleFilterLabel } from "./MusclePickerModal";

interface Props {
  mode: "select" | "manage";
  /** Rendered above the search box (screen title row). */
  header?: ReactNode;
  excludeIds?: ReadonlySet<string>;
  onSelect?: (id: string) => void;
  /** Bottom padding under the last card (floating bar, safe area). */
  bottomPadding?: number;
  /** Picking alternatives of this exercise: its other versions (same family), then exercises on the same main muscles (#304). */
  familyOf?: string;
  /** Picking for somebody else (a coach's trainee): their exercises, without the user's own history. */
  foreign?: { userId: string; exercises: ExerciseRow[] };
}

const NO_STATS: ReadonlyMap<string, ExerciseStatsResult> = new Map();

/** PWA ExerciseList: search, filters, the last used exercises and the rest A-Z. One component for the tab and the picker. */
export function ExerciseList({
  mode,
  header,
  excludeIds,
  onSelect,
  bottomPadding,
  familyOf,
  foreign,
}: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { userId: ownId } = useDb();
  const userId = foreign?.userId ?? ownId;
  const insets = useSafeAreaInsets();
  const clearance = useBarClearance();
  const focused = useIsFocused();
  const own = useExercises(focused);
  const all = foreign?.exercises ?? own;
  const history = useDbQuery(
    useCallback((db: Db) => {
      const rows = loadCompletedForStats(db);
      return { stats: new Map(allExerciseStats(rows).map((s) => [s.exerciseId, s])), times: timedStats(rows) };
    }, []),
    focused,
  );
  const stats = foreign ? NO_STATS : history.stats;
  const timesOf = (e: ExerciseRow) => (foreign ? undefined : shownTimes(history.times.get(e.id), e.timed, !!stats.get(e.id)?.lastReps));
  // Newest completed workout only, for the "Z ostatniego treningu" section (#340).
  const lastWorkouts = useDbQuery(useCallback((db: Db) => listWorkouts(db, { status: "COMPLETED", limit: 1 }), []), focused);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [musclesOpen, setMusclesOpen] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);
  const [onlyDone, setOnlyDone] = useState(false);

  const list = useMemo(() => {
    const listed = filterExercises(all, { userId, query, muscles: picked, onlyMine, excludeIds, uses: new Map([...stats].map(([id, s]) => [id, s.totalWorkouts])) });
    const target = familyOf ? all.find((e) => e.id === familyOf) : undefined;
    const family = target?.familyId ? listed.filter((e) => e.familyId === target.familyId && e.id !== familyOf) : [];
    // Picking alternatives: exercises on the same main muscles come right after the other versions (#304).
    const similar = target ? similarExercises(target, listed.filter((e) => !family.includes(e))) : [];
    const filtered = listed.filter((e) => !family.includes(e) && !similar.includes(e));
    const lastUsed = new Map([...stats].map(([id, s]) => [id, s.lastWorkoutDate]));
    // "Wykonywane": one flat list of the done ones, last done first (#304).
    if (onlyDone) return doneExercises(listed, lastUsed).map((e) => ({ e, summary: undefined, section: undefined }));
    // While searching or filtering only the ranked results show, without the last used ones (#304).
    const plain = !(query.trim() || picked.length > 0);
    // "Z ostatniego treningu": exercises of the last completed workout with their logged sets (#340), only in the plain picker.
    const bodyweight = new Set(all.filter((e) => e.equipment === "BODYWEIGHT").map((e) => e.id));
    const byId = new Map(filtered.map((e) => [e.id, e]));
    const last =
      mode === "select" && !familyOf && !foreign && plain
        ? lastWorkoutPicks(lastWorkouts ?? [], bodyweight, excludeIds ?? new Set<string>())
            .filter((p) => byId.has(p.exerciseId))
            .map((p) => ({ e: byId.get(p.exerciseId)!, summary: p.summary }))
        : [];
    const inLast = new Set(last.map((l) => l.e.id));
    const others = filtered.filter((e) => !inLast.has(e.id));
    const { recent, rest } = plain ? splitRecent(others, lastUsed) : { recent: [], rest: others };
    return [
      ...last.map((l, i) => ({ ...l, section: i === 0 ? lastWorkoutLabel(lastWorkouts ?? []) : undefined })),
      ...family.map((e, i) => ({ e, summary: undefined, section: i === 0 ? "Inne wersje" : undefined })),
      ...similar.map((e, i) => ({ e, summary: undefined, section: i === 0 ? "Alternatywy" : undefined })),
      ...recent.map((e, i) => ({ e, summary: undefined, section: i === 0 ? "Ostatnio używane" : undefined })),
      ...rest.map((e, i) => ({
        e,
        summary: undefined,
        section: i === 0 && recent.length + last.length + family.length + similar.length > 0 ? "Pozostałe" : undefined,
      })),
    ];
  }, [all, userId, query, picked, onlyMine, onlyDone, excludeIds, stats, familyOf, foreign, mode, lastWorkouts]);
  const select = useCallback(
    (id: string) => {
      Keyboard.dismiss();
      onSelect?.(id);
    },
    [onSelect],
  );

  const top = (
    <View>
      {header}
      <View style={[styles.section, { borderBottomColor: c.border }]}>
        <View {...(mode === "manage" && tourTarget("search"))}>
          <SearchField testID={mode === "select" ? "picker-search" : "exercise-search"} value={query} onChange={setQuery} placeholder="Szukaj ćwiczenia…" />
        </View>
      </View>
      <View
        style={[styles.section, styles.pills, { borderBottomColor: c.border, paddingVertical: 10 }]}
      >
        <View {...(mode === "manage" && tourTarget("parts"))}>
          <Pill
            testID="exercise-group"
            label={muscleFilterLabel(picked)}
            active={picked.length > 0}
            icon
            onPress={() => {
              Keyboard.dismiss();
              setMusclesOpen(true);
            }}
          />
        </View>
        {mode === "manage" ? (
          <Pill testID="exercise-filter-mine" label="Moje własne" active={onlyMine} onPress={() => setOnlyMine((v) => !v)} />
        ) : null}
        {foreign ? null : <Pill testID="exercise-filter-done" label="Wykonywane" active={onlyDone} onPress={() => setOnlyDone((v) => !v)} />}
      </View>
      <MusclePickerModal
        isOpen={musclesOpen}
        title="Partia"
        picked={picked}
        testID="exercise-group"
        onChange={setPicked}
        onClose={() => setMusclesOpen(false)}
      />
      <View style={{ height: 16 }} />
    </View>
  );

  return (
    <FlashList
      style={{ backgroundColor: mode === "manage" ? "transparent" : c.surface }}
      data={list}
      keyExtractor={(row) => row.e.id}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{
        paddingBottom: (bottomPadding ?? clearance) + (mode === "select" ? insets.bottom : 0),
      }}
      ItemSeparatorComponent={mode === "select" ? () => <View style={{ height: 10 }} /> : undefined}
      ListHeaderComponent={top}
      ListEmptyComponent={
        <View>
          <Text style={[styles.none, { color: c.textMuted }]}>
            {onlyDone && !query.trim() && picked.length === 0 && !onlyMine
              ? "Tu pojawią się ćwiczenia z Twoich treningów."
              : mode === "select" && excludeIds && excludeIds.size > 0 && !query.trim() && picked.length === 0
                ? "Wszystkie ćwiczenia zostały już dodane"
                : "Nie znaleziono ćwiczeń"}
          </Text>
          {onlyDone || onlyMine || picked.length > 0 || query.trim() !== "" ? (
            <Button
              variant="secondary"
              testID="exercises-show-all"
              style={styles.showAll}
              onPress={() => {
                setOnlyDone(false);
                setOnlyMine(false);
                setPicked([]);
                setQuery("");
              }}
            >
              Pokaż wszystkie ćwiczenia
            </Button>
          ) : null}
        </View>
      }
      renderItem={({ item: { e, section, summary }, index }) => (
        <View style={styles.cardWrap}>
          {section ? (
            <Text accessibilityRole="header" style={[styles.sectionLabel, mode === "manage" && index > 0 && styles.nextSection, { color: c.textSub }]}>{section}</Text>
          ) : null}
          {mode === "manage" ? (
            <View {...(index === 0 && tourTarget("open"))}>
              <ExerciseLine exercise={e} stats={stats.get(e.id)} times={timesOf(e)} first={index === 0 || !!section} last={index === list.length - 1 || !!list[index + 1]!.section} onSelect={select} />
            </View>
          ) : (
            <Card exercise={e} stats={stats.get(e.id)} times={timesOf(e)} summary={summary} onSelect={select} />
          )}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12, borderBottomWidth: 1 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  sectionLabel: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, marginTop: 4, marginBottom: 10 },
  nextSection: { marginTop: 20 },
  showAll: { alignSelf: "center" },
  none: {
    fontFamily: fonts.dmSans[400],
    fontSize: 13,
    lineHeight: 19.5,
    textAlign: "center",
    paddingVertical: 48,
  },
  cardWrap: { paddingHorizontal: 20 },
});
