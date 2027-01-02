import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import type { PreviousSetData } from "@/domain/previousSets";
import type { CoachTips } from "@/domain/coachTip";
import type { ExerciseHistory } from "@/domain/progression";
import type { ExerciseStatsResult } from "@/domain/stats";
import { isPlanSuperset, supersetDisplayOrder, supersetLabels, supersetRole } from "@/domain/superset";
import type { WorkoutItem, WorkoutPlan } from "@/domain/types";
import { fonts, useTheme } from "@/theme";
import { Button, tourTarget } from "@/ui";
import { canAddAllFromPlan } from "@/domain/planNext";
import type { ItemMachineView } from "@/domain/machineSetups";
import { PAIR_GAP, SupersetFrame } from "./SupersetFrame";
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
  /** A workout in progress (ADR 109): only `expanded` is on the screen, with the other one of its superset pair. */
  paged?: boolean;
  stats: Map<string, ExerciseStatsResult>;
  latestSetsByExerciseId: Map<string, string>;
  previousSetsByExerciseId: Map<string, PreviousSetData[]>;
  historyByExerciseId: Map<string, ExerciseHistory> | null;
  /** What the coach asks for, per exercise (ADR 177); only in a workout in progress. */
  coachTips?: CoachTips;
  /** Given only while the workout is in progress: marks the set that is a record (#613). */
  recordOf?: ItemCardProps["recordOf"];
  /** Timed sets of the last workout and the records (#591). */
  previousTimesByExerciseId?: Map<string, NonNullable<ItemCardProps["previousTimes"]>>;
  timesByExerciseId?: Map<string, { best: NonNullable<ItemCardProps["bestTime"]> }>;
  onSetTimed?: ItemCardProps["onSetTimed"];
  bodyKg?: ItemCardProps["bodyKg"];
  gymId?: ItemCardProps["gymId"];
  /** Machine of each machine-type item (#304). */
  machineByItemId?: Map<string, ItemMachineView>;
  /** The workout's plan while it is in progress: cards without sets offer "Zamień" (#295). */
  swapPlan?: WorkoutPlan | null;
  /** The workout's plan, if any: a pair the plan has is framed "ZALECANA SUPERSERIA" (#341). */
  plan?: WorkoutPlan | null;
  onSwap?: ItemCardProps["onSwap"];
  onToggle: ItemCardProps["onToggle"];
  onAddSet: ItemCardProps["onAddSet"];
  onRevealRow?: ItemCardProps["onRevealRow"];
  onExpanded?: ItemCardProps["onExpanded"];
  onPlannedSetsDone?: ItemCardProps["onPlannedSetsDone"];
  /** Superset pairs (#341): open the pair dialog for an item / unlink its pair. */
  onLinkSuperset?: ItemCardProps["onLinkSuperset"];
  onUnlink?: ItemCardProps["onUnlink"];
  onUpdateSet: ItemCardProps["onUpdateSet"];
  onDeleteSet: ItemCardProps["onDeleteSet"];
  onDeleteItem: ItemCardProps["onDeleteItem"];
  /** From the plan and still without a set: deleting it skips it (#653). */
  skips?: (item: WorkoutItem) => boolean;
  onUpdateNotes: ItemCardProps["onUpdateNotes"];
  /** Plan exercises still to add; with a plan the empty state offers to add them. */
  planRemaining?: { count: number; nextName?: string };
  /** An empty workout in progress without a plan: what to begin with (ADR 141). */
  firstExercise?: ReactNode;
  onAddNext?: () => void;
  onAddAll?: () => void;
  /** The next plan exercise, under the exercise with this id; a superset pair is not split (ADR 090). */
  planBanner?: { after: string; node: ReactNode };
}

/** The exercise cards of the workout, or the empty state (PWA WorkoutExerciseList). */
export function WorkoutExerciseList({
  items,
  isCompleted,
  canEdit,
  expanded,
  paged = false,
  stats,
  latestSetsByExerciseId,
  previousSetsByExerciseId,
  historyByExerciseId,
  coachTips,
  recordOf,
  previousTimesByExerciseId,
  timesByExerciseId,
  onSetTimed,
  bodyKg,
  gymId,
  machineByItemId,
  swapPlan,
  plan,
  onSwap,
  onToggle,
  onAddSet,
  onRevealRow,
  onExpanded,
  onPlannedSetsDone,
  onLinkSuperset,
  onUnlink,
  onUpdateSet,
  onDeleteSet,
  onDeleteItem,
  skips,
  onUpdateNotes,
  planRemaining,
  firstExercise,
  onAddNext,
  onAddAll,
  planBanner,
}: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const labels = supersetLabels(items);
  return (
    <View style={styles.list}>
      {items.length === 0 && firstExercise && !(planRemaining && planRemaining.count > 0) ? (
        firstExercise
      ) : items.length === 0 ? (
        <View style={[styles.none, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Text style={[styles.noneTitle, { color: c.text }]}>Ten trening jest jeszcze pusty</Text>
          {!isCompleted && planRemaining && planRemaining.count > 0 ? (
            <>
              <Text style={[styles.noneHint, { color: c.textMuted }]}>Jak dodać ćwiczenia z planu?</Text>
              <View {...tourTarget("add")} style={styles.noneActions}>
                {canAddAllFromPlan(items.length, planRemaining.count, isCompleted) ? (
                  <Button fullWidth testID="plan-empty-add-all" onPress={onAddAll}>
                    {`Dodaj wszystkie (${planRemaining.count})`}
                  </Button>
                ) : null}
                <Button variant="secondary" fullWidth testID="plan-empty-add-next" onPress={onAddNext}>
                  Po kolei
                </Button>
                {planRemaining.nextName ? (
                  <Text style={[styles.noneHint, { color: c.textMuted }]}>Pierwsze: {planRemaining.nextName}</Text>
                ) : null}
              </View>
            </>
          ) : null}
        </View>
      ) : (
        (() => {
          // The second exercise of a pair is shown right after the first (#341); a pair stands in one frame.
          const order = supersetDisplayOrder(items);
          const cards: ReactNode[] = [];
          // Closed exercises standing next to each other are rows of one card (ADR 080). Each stays an element of its own in
          // the list, so opening one keeps its state (an unsaved note). A superset pair joins only inside its frame.
          const joined = (a: number | undefined, b: number | undefined) =>
            a !== undefined && b !== undefined && expanded !== items[a]!.id && expanded !== items[b]!.id && labels[a]?.[0] === labels[b]?.[0] && (!!labels[a] || items[a]!.id !== planBanner?.after);
          // The others stay mounted, out of sight, so switching keeps an unsaved note.
          const offScreen = (...group: number[]) => (paged && !group.some((i) => items[i]!.id === expanded) ? OFF_SCREEN : null);
          for (let pos = 0; pos < order.length; pos++) {
            const index = order[pos]!;
            const card = (i: number, p: number) => {
              const item = items[i]!;
              const joinedAbove = joined(order[p - 1], i);
              return (
                // The gap differs inside a pair's frame.
                <View key={item.id} {...(!labels[i] && offScreen(i))} style={!labels[i] && offScreen(i) ? styles.offScreen : joinedAbove && { marginTop: labels[i] ? -PAIR_GAP : -LIST_GAP }}>
                  <WorkoutItemCard
                    joinedAbove={joinedAbove}
                    joinedBelow={joined(i, order[p + 1])}
                    item={item}
                    number={p + 1}
                    canEdit={canEdit}
                    isExpanded={expanded === item.id}
                    paged={paged}
                    stats={stats.get(item.exerciseId)}
                    lastSetsSummary={latestSetsByExerciseId.get(item.exerciseId)}
                    previousSets={previousSetsByExerciseId.get(item.exerciseId)}
                    previousTimes={previousTimesByExerciseId?.get(item.exerciseId)}
                    bestTime={timesByExerciseId?.get(item.exerciseId)?.best}
                    onSetTimed={onSetTimed}
                    history={historyByExerciseId?.get(item.exerciseId)}
                    coachTip={coachTips?.[item.exerciseId]}
                    recordOf={recordOf}
                    bodyKg={bodyKg}
                    gymId={gymId}
                    machine={machineByItemId?.get(item.id)}
                    swapChoices={swapPlan && item.sets.length === 0 ? swapChoices(swapPlan, item.exerciseId) : undefined}
                    onSwap={onSwap}
                    onToggle={onToggle}
                    onAddSet={onAddSet}
                    onRevealRow={onRevealRow}
                    onExpanded={onExpanded}
                    onPlannedSetsDone={onPlannedSetsDone}
                    supersetLabel={labels[i]}
                    onLinkSuperset={onLinkSuperset && supersetRole(items, i) === null ? onLinkSuperset : undefined}
                    onUnlink={onUnlink && labels[i] ? onUnlink : undefined}
                    onUpdateSet={onUpdateSet}
                    onDeleteSet={onDeleteSet}
                    onDeleteItem={onDeleteItem}
                    skips={skips?.(item)}
                    onUpdateNotes={onUpdateNotes}
                  />
                </View>
              );
            };
            if (supersetRole(items, index) === "first") {
              const second = order[pos + 1]!;
              const group = items[index]!.supersetGroup;
              cards.push(
                <View key={`pair-${group}`} {...offScreen(index, second)} style={offScreen(index, second) && styles.offScreen}>
                <SupersetFrame testID={`superset-frame-${group}`} pill={isPlanSuperset(plan?.items, group) ? "⇄ ZALECANA SUPERSERIA" : "⇄ SUPERSERIA"}>
                  {card(index, pos)}
                  {card(second, pos + 1)}
                </SupersetFrame>
                </View>,
              );
              pos++;
              if (items[second]!.id === planBanner?.after) cards.push(<View key="plan-banner">{planBanner.node}</View>);
            } else {
              cards.push(card(index, pos));
            }
            if (items[index]!.id === planBanner?.after) cards.push(<View key="plan-banner">{planBanner.node}</View>);
          }
          return cards;
        })()
      )}
    </View>
  );
}

const LIST_GAP = 12;
/** Not reachable by touch or a screen reader; no height, so a window opened from the card still shows. */
const OFF_SCREEN = { pointerEvents: "none", accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const;

const styles = StyleSheet.create({
  list: { gap: LIST_GAP },
  offScreen: { position: "absolute", width: "100%", height: 0, overflow: "hidden", opacity: 0 },
  none: {
    alignItems: "center",
    paddingVertical: 48,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: "dashed",
  },
  noneTitle: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 22.5, marginBottom: 4 },
  noneActions: { alignSelf: "stretch", gap: 8, marginTop: 8, paddingHorizontal: 16 },
  noneHint: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5, textAlign: "center" },
});
