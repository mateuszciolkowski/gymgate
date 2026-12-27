import { useMemo, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { weightOn } from "@/domain/bodyWeight";
import { summaryStats } from "@/domain/summaryStats";
import { localDayString } from "@/domain/workoutDates";
import { BodyWeightDialog, useBodyWeights } from "@/features/bodyWeight";
import { loadWeightTracking } from "@/features/settings/progressionStore";
import { useStatsUnit } from "@/features/settings/weightUnitStore";
import { fonts, useTheme } from "@/theme";
import type { useStats } from "./queries";
import { SummaryStatsCard } from "./SummaryStatsCard";

/** "Twoje osiągnięcia" (ADR 062), in Statystyki since ADR 112: the tiles the user picks, with the weight entry (PWA AchievementsSection). */
export function AchievementsSection({ workouts, goals }: Pick<ReturnType<typeof useStats>, "workouts" | "goals">) {
  const { theme } = useTheme();
  const weights = useBodyWeights();
  const unit = useStatsUnit();
  const [weighing, setWeighing] = useState(false);
  const today = localDayString(new Date());
  const stats = useMemo(() => summaryStats(workouts, new Date(), { goals, bodyWeights: weights, unit }), [workouts, goals, weights, unit]);
  return (
    <>
      <Text style={[styles.label, { color: theme.colors.textSub }]}>Twoje osiągnięcia</Text>
      <SummaryStatsCard stats={stats} tracking={loadWeightTracking(weights.length > 0)} weightDue={!weights.some((e) => e.date === today)} onAddWeight={() => setWeighing(true)} />
      {weighing ? <BodyWeightDialog date={today} initialKg={weightOn(weights, today)?.kg ?? null} onClose={() => setWeighing(false)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, marginBottom: 10 },
});
