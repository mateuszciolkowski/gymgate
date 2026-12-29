import { useCallback, useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { listPlans } from "@/db/repositories";
import type { Db } from "@/db/types";
import { byUse, mainPartLabels } from "@/domain/exerciseFilter";
import type { ExerciseStatsResult } from "@/domain/stats";
import { PlanExerciseRow } from "@/features/plans/PlanExerciseRow";
import { useDbQuery } from "@/providers";
import { cardShape, fonts, pwaBarlow, useTheme } from "@/theme";
import { Icon } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";
import { useExercises } from "./queries";

/** An empty workout without a plan (ADR 141, PWA FirstExercise): the exercises done most often, or for a newcomer those most ready plans have, each added with one tap. */
export function FirstExercise({ stats, lastSets, onAdd, onOpenAll }: {
  stats: ReadonlyMap<string, ExerciseStatsResult>;
  /** By exercise id. */
  lastSets: ReadonlyMap<string, string>;
  onAdd: (exerciseId: string) => void;
  onOpenAll: () => void;
}) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const exercises = useExercises();
  const plans = useDbQuery(useCallback((db: Db) => listPlans(db, "builtin", ""), []));
  const { usual, own } = useMemo(() => {
    const most = (counts: ReadonlyMap<string, number>) => exercises.filter((e) => counts.get(e.id)).sort(byUse(counts)).slice(0, 4);
    const own = most(new Map([...stats].map(([id, s]) => [id, s.totalWorkouts])));
    if (own.length > 0) return { usual: own, own: true };
    const planned = new Map<string, number>();
    for (const p of plans) for (const i of p.items) planned.set(i.exerciseId, (planned.get(i.exerciseId) ?? 0) + 1);
    return { usual: most(planned), own: false };
  }, [exercises, stats, plans]);
  return (
    <View testID="first-exercise">
      <Text accessibilityRole="header" style={[styles.title, display(800, true), { color: c.text }]}>Od czego zaczynasz?</Text>
      <Text style={[styles.text, { color: c.textSub }]}>{own ? "Ćwiczenia, które robisz najczęściej" : "Dodaj pierwsze ćwiczenie. Te są w większości planów."}</Text>
      <View style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}>
        {usual.map((e, i) => {
          const last = lastSets.get(e.id)?.split(", ")[0];
          return (
            <PlanExerciseRow
              key={e.id}
              exercise={e}
              name={e.name}
              sub={last ? `Ostatnio ${last}` : mainPartLabels(e).join(", ")}
              first={i === 0}
              action={
                <Pressable accessibilityRole="button" accessibilityLabel={`Dodaj: ${e.name}`} testID={`first-add-${e.id}`} hitSlop={4} onPress={() => onAdd(e.id)} style={({ pressed }) => [styles.add, { backgroundColor: c.surface3, opacity: pressed ? 0.7 : 1 }]}>
                  <Icon name="plus" size={18} strokeWidth={2.5} color={c.text} />
                </Pressable>
              }
            />
          );
        })}
        <Pressable accessibilityRole="button" testID="first-all" onPress={onOpenAll} style={[styles.all, usual.length > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
          <Text style={[styles.allText, { color: c.text }]}>Wszystkie ćwiczenia</Text>
          <Icon name="chevronRight" size={15} color={c.textMuted} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: pwaBarlow[800], fontSize: 22, lineHeight: 28 },
  text: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 20, marginTop: 4, marginBottom: 12 },
  card: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 16 },
  add: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  all: { minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  allText: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 21 },
});
