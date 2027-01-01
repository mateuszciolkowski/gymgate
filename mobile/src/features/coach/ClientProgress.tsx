import { workSets } from "@/domain/timedSets";
import { usePreventRemove } from "expo-router";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { fmtListDate, fmtDuration, workoutsWord } from "@/domain/formatters";
import { MUSCLE_PERIODS, recentMuscleLoad } from "@/domain/muscleLoad";
import { foldSets, shownSet } from "@/domain/sessionTimeline";
import type { Workout } from "@/domain/types";
import { weeklyMuscleSets } from "@/domain/weeklyCharts";
import { weeklyHistory } from "@/domain/weeklyStreak";
import { MusclesCard } from "@/features/stats/MusclesCard";
import { WeeklyChartsCard } from "@/features/stats/WeeklyChartsCard";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Button, EmptyState, ScreenContainer } from "@/ui";
import { ClientExercise } from "./ClientExercise";
import { useCoachApi } from "./coachApi";
import { LoadState, message, Note, useCard } from "./parts";
import { recordText, trainedExercises } from "./trainedExercises";
import { useStatsUnit } from "@/features/settings/weightUnitStore";

const WEEKS = 8;
const PAGE = 10;

function Section({ title, children }: { title: string; children: ReactNode }) {
  const c = useTheme().theme.colors;
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: c.text }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

/** One trainee's workouts, read only, and the settings of an exercise (ADR 074, 174; PWA ClientProgress): weeks, muscles, exercises with records, history. */
export function ClientProgress({ clientId, header }: { clientId: string; header: ReactNode }) {
  const c = useTheme().theme.colors;
  const card = useCard();
  const api = useCoachApi();
  const [workouts, setWorkouts] = useState<Workout[] | null>(null);
  const [error, setError] = useState("");
  const unit = useStatsUnit();
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [allExercises, setAllExercises] = useState(false);
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(new Set());

  const load = useCallback(() => api.clientWorkouts(clientId).then(setWorkouts, (e) => setError(message(e))), [api, clientId]);
  useEffect(() => void load(), [load]);

  const { weeks, muscleSets, loads, exercises } = useMemo(() => {
    const done = workouts ?? [];
    const now = new Date();
    return {
      weeks: weeklyHistory(done, now).slice(0, WEEKS),
      muscleSets: weeklyMuscleSets(done, now),
      loads: MUSCLE_PERIODS.map((p) => recentMuscleLoad(done, now, p.days)),
      exercises: trainedExercises(done).map((e) => ({ ...e, record: recordText(done, e, unit) })),
    };
  }, [workouts, unit]);
  const most = Math.max(1, ...weeks.map((w) => w.count));
  const open = exercises.find((e) => e.id === exerciseId);
  const toggle = (id: string) =>
    setUnfolded((ids) => {
      const next = new Set(ids);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  // Back (button, swipe) closes the exercise first; a tab or the menu leaves the whole panel.
  const [left, setLeft] = useState(false);
  usePreventRemove(!!open && !left, ({ data: { action }, repeat }) => {
    if (action.type === "GO_BACK" || action.type === "POP") return setExerciseId(null);
    setLeft(true);
    repeat();
  });

  return (
    <View style={styles.flex}>
      {/* Stays under an open exercise: the place on the list and the opened workouts are there on the way back. */}
      <View style={styles.flex} accessibilityElementsHidden={!!open} importantForAccessibility={open ? "no-hide-descendants" : "auto"}>
        <ScreenContainer>
          {header}
          {!workouts ? <LoadState error={error} onRetry={() => { setError(""); void load(); }} /> : null}
          {workouts?.length === 0 ? <EmptyState title="Ta osoba nie ma jeszcze treningów" description="Zobaczysz tu każdy zakończony trening." /> : null}
          {workouts && workouts.length > 0 ? (
            <>
              <Section title="Treningi w tygodniu">
                <View style={card}>
                  {weeks.map((w, i) => {
                    const label = i === 0 ? "Ten tydzień" : w.label;
                    return (
                      <View key={w.label} testID="client-week" accessible accessibilityLabel={`${label}: ${w.count} ${workoutsWord(w.count)}`} style={styles.week}>
                        <Text numberOfLines={1} style={[styles.weekLabel, { color: c.text }]}>{label}</Text>
                        <View style={[styles.track, { backgroundColor: c.surface2 }]}>
                          <View style={{ width: `${(w.count / most) * 100}%`, height: "100%", borderRadius: 4, backgroundColor: c.a2 }} />
                        </View>
                        <Text style={[styles.weekCount, tabularNums, { color: c.text }]}>{w.count}</Text>
                      </View>
                    );
                  })}
                </View>
              </Section>

              <WeeklyChartsCard muscles={muscleSets} />
              <MusclesCard loads={loads} />

              <Section title="Ćwiczenia i rekordy">
                {(allExercises ? exercises : exercises.slice(0, PAGE)).map((e) => (
                  <Pressable key={e.id} accessibilityRole="button" testID={`client-exercise-${e.id}`} onPress={() => setExerciseId(e.id)} style={[card, styles.exercise]}>
                    <Text numberOfLines={2} style={[styles.name, { color: c.text }]}>{e.name}</Text>
                    <Text style={[styles.record, tabularNums, { color: c.a2 }]}>{e.record}</Text>
                  </Pressable>
                ))}
                {!allExercises && exercises.length > PAGE ? (
                  <Button variant="ghost" fullWidth onPress={() => setAllExercises(true)}>{`Pokaż wszystkie (${exercises.length})`}</Button>
                ) : null}
              </Section>

              <Section title="Historia">
                {workouts.slice(0, shown).map((w) => {
                  const isOpen = unfolded.has(w.id);
                  return (
                    <View key={w.id} style={card}>
                      <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} testID={`client-workout-${w.id}`} onPress={() => toggle(w.id)}>
                        <Text style={[styles.record, { color: c.text }]}>{w.workoutName || "Trening"}</Text>
                        <Note>{[fmtListDate(w.workoutDate), w.durationSeconds && fmtDuration(w.durationSeconds)].filter(Boolean).join(" · ")}</Note>
                      </Pressable>
                      {isOpen
                        ? w.items.map((item) => (
                            <View key={item.id} style={styles.item}>
                              <Note tone="textSub">{item.exercise.name}</Note>
                              <Text style={[styles.sets, tabularNums, { color: c.text }]}>
                                {foldSets(workSets(item.sets).map(shownSet), unit) || "bez serii"}
                              </Text>
                            </View>
                          ))
                        : null}
                    </View>
                  );
                })}
                {workouts.length > shown ? (
                  <Button variant="ghost" fullWidth onPress={() => setShown((n) => n + PAGE)}>{`Pokaż więcej (${workouts.length - shown})`}</Button>
                ) : null}
              </Section>
            </>
          ) : null}
        </ScreenContainer>
      </View>
      {workouts && open ? (
        <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }]}>
          <ClientExercise clientId={clientId} exercise={open} workouts={workouts} onBack={() => setExerciseId(null)} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { marginBottom: 16 },
  sectionTitle: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5, marginBottom: 10 },
  week: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 },
  weekLabel: { width: 112, fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  weekCount: { width: 28, textAlign: "right", fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  track: { flex: 1, height: 8, borderRadius: 4 },
  exercise: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  name: { flex: 1, fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 21 },
  record: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  item: { marginTop: 10 },
  sets: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
});
