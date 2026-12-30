import { useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { getProfile, listExercises, listGyms, listMachines, loadCompletedForStats } from "@/db/repositories";
import type { Db } from "@/db/types";
import { gymNamesById } from "@/domain/gymSearch";
import { fmtListDate } from "@/domain/formatters";
import { gymLabel, gymSetText, gymSetupResults, resultGyms } from "@/domain/gymResults";
import { homeGymId, isMachineExercise } from "@/domain/machineRatio";
import { useDbQuery } from "@/providers";
import { cardShape, fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { EmptyState, ScreenContainer, ScreenHeader } from "@/ui";
import { GymChips } from "./GymChips";
import { useStatsUnit } from "@/features/settings/weightUnitStore";

/**
 * "Ciężary na siłowniach" (#335, PWA GymWeightsScreen), opened at the bottom of Ćwiczenia: pick a gym, see the exercises
 * done there with the last set and the best set; a machine exercise on named machines has one row per machine. Reads
 * only the local database, so it works offline.
 */
export function GymWeightsScreen() {
  const unit = useStatsUnit();
  const { theme, display } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const data = useDbQuery(
    useCallback((db: Db) => {
      const workouts = loadCompletedForStats(db);
      const machines = listMachines(db);
      const equipment = new Map(listExercises(db).map((e) => [e.id, e]));
      const machineGym = Object.fromEntries(machines.map((m) => [m.id, m.gymId]));
      const results = gymSetupResults(workouts, homeGymId(getProfile(db)?.defaultGymId ?? null, workouts), machineGym, (id) => isMachineExercise(equipment.get(id)?.equipment));
      return {
        results,
        gymNames: gymNamesById(listGyms(db)),
        machineNames: Object.fromEntries(machines.map((m) => [m.id, m.name])),
        exerciseNames: Object.fromEntries([...equipment].map(([id, e]) => [id, e.name])),
      };
    }, []),
  );
  const results = useMemo(() => data?.results ?? [], [data]);
  const gymKeys = useMemo(() => resultGyms(results), [results]);
  const [picked, setPicked] = useState<string | null>(null);
  // The gym of the newest result until one is picked.
  const gym = picked !== null && gymKeys.includes(picked) ? picked : (gymKeys[0] ?? null);
  const names = data?.exerciseNames ?? {};
  const rows = useMemo(
    () =>
      results
        .filter((r) => r.gym === gym && names[r.exerciseId] !== undefined)
        .sort((a, b) => names[a.exerciseId]!.localeCompare(names[b.exerciseId]!, "pl") || a.setup.localeCompare(b.setup)),
    [results, gym, names],
  );

  return (
    <ScreenContainer>
      <ScreenHeader title="Ciężary na siłowniach" onBack={() => router.back()} />
      {gym === null ? (
        <View style={[styles.empty, { backgroundColor: c.surface, borderColor: c.borderMed }]}>
          <EmptyState title="Tu zobaczysz swoje ciężary" description="Po pierwszym treningu pokażemy, ile dźwigasz na każdej siłowni i maszynie." />
        </View>
      ) : (
        <>
          {gymKeys.length > 1 ? (
            <View style={styles.chips}>
              <GymChips gyms={gymKeys} names={data?.gymNames ?? {}} selected={gym} onSelect={setPicked} all={false} testID="gym-weights-picker" />
            </View>
          ) : null}
          <Text style={[styles.gymName, { color: c.textSub }]}>{gymLabel(gym, data?.gymNames ?? {})}</Text>
          <View testID="gym-weights-list" style={styles.list}>
            {rows.map((r) => (
              <Pressable
                key={`${r.exerciseId}|${r.setup}`}
                accessibilityRole="button"
                testID={`gym-weights-row-${r.exerciseId}-${r.setup}`}
                onPress={() => router.push({ pathname: "/stats-exercise", params: { id: r.exerciseId } })}
                style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}
              >
                <Text style={[styles.title, display(700, true), { color: c.text }]}>
                  {names[r.exerciseId]}
                  {r.machineId && data?.machineNames[r.machineId] ? ` · ${data.machineNames[r.machineId]}` : ""}
                </Text>
                <Text style={[styles.line, { color: c.textSub }, tabularNums]}>
                  Ostatnio: <Text style={[styles.strong, { color: c.text }]}>{gymSetText(r.last, unit)}</Text> · {fmtListDate(r.last.date)}
                </Text>
                <Text style={[styles.line, { color: c.textSub }, tabularNums]}>
                  Najlepsza seria: <Text style={[styles.strong, { color: c.a2 }]}>{gymSetText(r.best, unit)}</Text> · {fmtListDate(r.best.date)}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  empty: { borderRadius: 16, borderWidth: 1, borderStyle: "dashed", padding: 12 },
  chips: { marginBottom: 12 },
  gymName: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, marginBottom: 8 },
  list: { gap: 10 },
  card: { padding: 14, gap: 2 },
  title: { fontFamily: pwaBarlow[700], fontSize: 16, lineHeight: 21 },
  line: { fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 19 },
  strong: { fontFamily: fonts.dmSans[700] },
});
