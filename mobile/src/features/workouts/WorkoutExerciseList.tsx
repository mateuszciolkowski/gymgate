import { StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import type { PreviousSetData } from "@/domain/previousSets";
import type { ExerciseHistory } from "@/domain/progression";
import type { ExerciseStatsResult } from "@/domain/stats";
import type { WorkoutItem, WorkoutPlan } from "@/domain/types";
import { fonts, useTheme } from "@/theme";
import { Button } from "@/ui";
import type { ItemMachineView } from "./machineContext";
import { WorkoutItemCard, type ItemCardProps } from "./WorkoutItemCard";

export type SwapChoice = { id: string; name: string };

/**
 * The other choices of the plan slot `exerciseId` belongs to (#295): the plan exercise and its known alternatives,
 * minus `exerciseId` itself. Empty when it is in no slot with alternatives.
 */
export function swapChoices(plan: WorkoutPlan | null | undefined, exerciseId: string): SwapChoice[] {
  const slot = plan?.items.find((i) => i.exerciseId === exerciseId || (i.alternatives ?? []).some((a) => a.id === exerciseId));
  if (!slot?.alternatives?.length) return [];
  return [{ id: slot.exerciseId, name: slot.exercise.name }, ...slot.alternatives].filter((c) => c.id !== exerciseId);
}

interface Props {
  /** Items sorted by `orderInWorkout`, with a pending-delete set already hidden. */
  items: WorkoutItem[];
  isCompleted: boolean;
  canEdit: boolean;
  expanded: string | null;
  fresh: string | null;
  stats: Map<string, ExerciseStatsResult>;
  latestSetsByExerciseId: Map<string, string>;
  previousSetsByExerciseId: Map<string, PreviousSetData[]>;
  historyByExerciseId: Map<string, ExerciseHistory> | null;
  bodyKg?: ItemCardProps["bodyKg"];
  /** Machine of each machine-type item (#304). */
  machineByItemId?: Map<string, ItemMachineView>;
  /** The workout's plan while it is in progress: cards without sets offer "Zamień" (#295). */
  swapPlan?: WorkoutPlan | null;
  onSwap?: ItemCardProps["onSwap"];
  onToggle: ItemCardProps["onToggle"];
  onAddSet: ItemCardProps["onAddSet"];
  onRevealRow?: ItemCardProps["onRevealRow"];
  onUpdateSet: ItemCardProps["onUpdateSet"];
  onDeleteSet: ItemCardProps["onDeleteSet"];
  onDeleteItem: ItemCardProps["onDeleteItem"];
  onUpdateNotes: ItemCardProps["onUpdateNotes"];
  /** Plan exercises still to add; with a plan the empty state offers to add them. */
  planRemaining?: { count: number; nextName: string | null };
  onAddNext?: () => void;
  onAddAll?: () => void;
}

/** The exercise cards of the workout, or the empty state (PWA WorkoutExerciseList). */
export function WorkoutExerciseList({
  items,
  isCompleted,
  canEdit,
  expanded,
  fresh,
  stats,
  latestSetsByExerciseId,
  previousSetsByExerciseId,
  historyByExerciseId,
  bodyKg,
  machineByItemId,
  swapPlan,
  onSwap,
  onToggle,
  onAddSet,
  onRevealRow,
  onUpdateSet,
  onDeleteSet,
  onDeleteItem,
  onUpdateNotes,
  planRemaining,
  onAddNext,
  onAddAll,
}: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View style={styles.list}>
      {items.length === 0 ? (
        <View style={[styles.none, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Text style={[styles.noneTitle, { color: c.text }]}>Brak ćwiczeń w tej sesji</Text>
          {!isCompleted && planRemaining && planRemaining.count > 0 ? (
            <>
              {planRemaining.nextName ? (
                <Text style={[styles.noneHint, styles.noneNext, { color: c.textMuted }]}>{`Kolejne z planu: ${planRemaining.nextName}`}</Text>
              ) : null}
              <View style={styles.noneActions}>
                {planRemaining.count > 1 ? (
                  <Button fullWidth testID="plan-empty-add-all" onPress={onAddAll}>
                    {`Dodaj cały plan (${planRemaining.count})`}
                  </Button>
                ) : null}
                <Button variant="secondary" fullWidth testID="plan-empty-add-next" onPress={onAddNext}>
                  Dodaj następne
                </Button>
              </View>
            </>
          ) : null}
          {!isCompleted && !(planRemaining && planRemaining.count > 0) ? (
            <Text style={[styles.noneHint, { color: c.textMuted }]}>
              Kliknij „Dodaj ćwiczenie” na dole ekranu
            </Text>
          ) : null}
        </View>
      ) : (
        items.map((item, index) => (
          <WorkoutItemCard
            key={item.id}
            item={item}
            number={index + 1}
            canEdit={canEdit}
            isExpanded={expanded === item.id}
            autoDraft={fresh === item.id}
            stats={stats.get(item.exerciseId)}
            lastSetsSummary={latestSetsByExerciseId.get(item.exerciseId)}
            previousSets={previousSetsByExerciseId.get(item.exerciseId)}
            history={historyByExerciseId?.get(item.exerciseId)}
            bodyKg={bodyKg}
            machine={machineByItemId?.get(item.id)}
            swapChoices={swapPlan && item.sets.length === 0 ? swapChoices(swapPlan, item.exerciseId) : undefined}
            onSwap={onSwap}
            onToggle={onToggle}
            onAddSet={onAddSet}
            onRevealRow={onRevealRow}
            onUpdateSet={onUpdateSet}
            onDeleteSet={onDeleteSet}
            onDeleteItem={onDeleteItem}
            onUpdateNotes={onUpdateNotes}
          />
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  none: {
    alignItems: "center",
    paddingVertical: 48,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: "dashed",
  },
  noneTitle: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 22.5, marginBottom: 4 },
  noneNext: { marginBottom: 12 },
  noneActions: { alignSelf: "stretch", gap: 8, paddingHorizontal: 16 },
  noneHint: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5, textAlign: "center" },
});
