import { withoutPendingSet, type PendingSetDelete } from "./useUndoableSetDelete";
import { useMemo, type ComponentProps, type ReactNode } from "react";
import { clientKey, type ExerciseStats, type WorkoutItem } from "@/types";
import type { CoachTips } from "@/utils/coachTip";
import type { ExerciseHistory } from "@/utils/progression";
import { Button } from "@/components/ui";
import { canAddAllFromPlan } from "@/utils/planChecklist";
import { isPlanSuperset, supersetDisplayOrder, supersetLabels } from "@/utils/superset";
import { SupersetFrame } from "@/components/SupersetFrame";
import { WorkoutItemCard } from "./WorkoutItemCard";

type CardProps = ComponentProps<typeof WorkoutItemCard>;

interface WorkoutExerciseListProps {
  /** Items already sorted by `orderInWorkout`. */
  items: WorkoutItem[];
  /** The set hidden while its delete can still be undone. */
  pendingSetDelete: PendingSetDelete | null;
  isCompleted: boolean;
  isEditMode: boolean;
  expandedItemId: string | null;
  /** Beside the history on a computer (ADR 095): every exercise shows its sets and `expandedItemId` is the one folded. */
  allOpen?: boolean;
  /** A workout in progress (ADR 109): only `expandedItemId` is on the screen, with the other one of its superset pair. */
  paged?: boolean;
  allStats: ExerciseStats[];
  latestSetsByExerciseId: Map<string, string>;
  previousSetsByExerciseId: Map<string, CardProps["previousSets"]>;
  historyByExerciseId: Map<string, ExerciseHistory> | null;
  /** What the coach asks for, per exercise (ADR 177); only in a workout in progress. */
  coachTips?: CoachTips;
  /** Exercises measured in time, with the timed sets of the last workout and the records (#591). */
  timedExerciseIds?: ReadonlySet<string>;
  previousTimesByExerciseId?: Map<string, NonNullable<CardProps["previousTimes"]>>;
  timesByExerciseId?: Map<string, { best: NonNullable<CardProps["bestTime"]> }>;
  onSetTimed?: CardProps["onSetTimed"];
  /** Machine of each machine-type item, by item id (#304). */
  machineByItemId?: Map<string, NonNullable<CardProps["machine"]>>;
  /** Plan swap choices per exercise id (#295); empty without a plan. */
  swapOptionsByExerciseId?: Map<string, NonNullable<CardProps["swapOptions"]>>;
  onSwapExercise?: CardProps["onSwap"];
  bodyKgToday?: CardProps["bodyKgToday"];
  gymId?: CardProps["gymId"];
  onToggleExpand: CardProps["onToggleExpand"];
  onUpdateSet: CardProps["onUpdateSet"];
  onDeleteSet: CardProps["onDeleteSet"];
  onAddSet: CardProps["onAddSet"];
  onDeleteExercise: CardProps["onDeleteExercise"];
  onUpdateExerciseNotes: CardProps["onUpdateExerciseNotes"];
  /** Superset menu actions of an exercise (#341). */
  onOpenSuperset?: CardProps["onOpenSuperset"];
  onUnlinkSuperset?: CardProps["onUnlinkSuperset"];
  onPlannedSetsDone?: CardProps["onPlannedSetsDone"];
  /** Items of the plan the workout was started from: a pair it recommends is framed "ZALECANA SUPERSERIA". */
  planItems?: Array<{ exerciseId: string; orderInPlan: number; alternativeExerciseIds?: string[]; supersetGroup?: string | null }>;
  /** Plan exercises still to add; with a plan the empty state offers all at once or one by one (ADR 083). */
  planRemaining?: { count: number; nextName?: string };
  /** An empty workout in progress without a plan: what to begin with (ADR 141). */
  firstExercise?: ReactNode;
  onAddNextFromPlan?: () => void;
  onAddAllFromPlan?: () => void;
  /** From the plan and still without a set: deleting it skips it (#653). */
  skips?: (item: WorkoutItem) => boolean;
  /** The next plan exercise, under the exercise with this key; a superset pair is not split (ADR 090). */
  planBanner?: { after: string; node: ReactNode };
  /** The user's workouts, to mark a record in the one in progress. */
  recordOf?: (item: WorkoutItem) => number;
}

/** The exercise cards of the workout, or the empty state. */
export function WorkoutExerciseList({
  items,
  pendingSetDelete,
  isCompleted,
  isEditMode,
  expandedItemId,
  allOpen = false,
  paged = false,
  allStats,
  latestSetsByExerciseId,
  previousSetsByExerciseId,
  historyByExerciseId,
  coachTips,
  timedExerciseIds,
  previousTimesByExerciseId,
  timesByExerciseId,
  onSetTimed,
  machineByItemId,
  swapOptionsByExerciseId,
  onSwapExercise,
  bodyKgToday,
  gymId,
  onToggleExpand,
  onUpdateSet,
  onDeleteSet,
  onAddSet,
  onDeleteExercise,
  onUpdateExerciseNotes,
  onOpenSuperset,
  onUnlinkSuperset,
  onPlannedSetsDone,
  planItems,
  firstExercise,
  planRemaining,
  onAddNextFromPlan,
  onAddAllFromPlan,
  planBanner,
  skips,
  recordOf,
}: WorkoutExerciseListProps) {
  const visibleItems = withoutPendingSet(items, pendingSetDelete);
  // A record shows as it is set (ADR 138); a finished workout has its own list of them.
  const recordAt = useMemo(
    () => new Map(recordOf ? withoutPendingSet(items, pendingSetDelete).map((i) => [clientKey(i), recordOf(i)]) : []),
    [items, pendingSetDelete, recordOf],
  );
  const labels = supersetLabels(visibleItems);
  const order = supersetDisplayOrder(visibleItems);
  const isOpen = (index: number | undefined) => index !== undefined && (expandedItemId === clientKey(visibleItems[index]!)) !== allOpen;
  const bannerUnder = (index: number) => planBanner !== undefined && clientKey(visibleItems[index]!) === planBanner.after;
  // Closed exercises standing next to each other are rows of one card (ADR 080). Each stays an element of its own in the
  // list, so opening one keeps its state (an unsaved note). A superset pair is a list of its own inside its frame.
  const joined = (a: number | undefined, b: number | undefined) =>
    a !== undefined && b !== undefined && !isOpen(a) && !isOpen(b) && labels[a]?.[0] === labels[b]?.[0] && (!!labels[a] || !bannerUnder(a));
  // The others stay in the page, out of sight, so switching keeps an unsaved note.
  const offScreen = (...group: number[]) => paged && !group.some(isOpen);
  const renderCard = (index: number, position: number) => {
    const item = visibleItems[index]!;
    const joinedAbove = joined(order[position - 1], index);
    return (
      <div key={clientKey(item)} hidden={!labels[index] && offScreen(index)} className={paged && !labels[index] ? "gg-exercise-page" : joinedAbove ? "-mt-3" : undefined}>
        <WorkoutItemCard
          item={item}
          recordIndex={recordAt.get(clientKey(item))}
          exerciseNumber={position + 1}
          isCompleted={isCompleted}
          isEditMode={isCompleted && isEditMode}
          isExpanded={(expandedItemId === clientKey(item)) !== allOpen}
          highlight={!allOpen}
          paged={paged}
          stats={allStats.find((s) => s.exerciseId === item.exerciseId)}
          lastSetsSummary={latestSetsByExerciseId.get(item.exerciseId)}
          lastExerciseNote={item.previousNote ?? undefined}
          previousSets={previousSetsByExerciseId.get(item.exerciseId)}
          timed={timedExerciseIds?.has(item.exerciseId)}
          previousTimes={previousTimesByExerciseId?.get(item.exerciseId)}
          bestTime={timesByExerciseId?.get(item.exerciseId)?.best}
          onSetTimed={onSetTimed}
          history={historyByExerciseId?.get(item.exerciseId)}
          coachTip={coachTips?.[item.exerciseId]}
          machine={machineByItemId?.get(item.id)}
          gymId={gymId}
          swapOptions={swapOptionsByExerciseId?.get(item.exerciseId)}
          onSwap={onSwapExercise}
          bodyKgToday={bodyKgToday}
          onToggleExpand={onToggleExpand}
          onUpdateSet={onUpdateSet}
          onDeleteSet={onDeleteSet}
          onAddSet={onAddSet}
          onDeleteExercise={onDeleteExercise}
          skips={skips?.(item)}
          onUpdateExerciseNotes={onUpdateExerciseNotes}
          supersetLabel={labels[index]}
          onOpenSuperset={onOpenSuperset}
          onUnlinkSuperset={onUnlinkSuperset}
          onPlannedSetsDone={onPlannedSetsDone}
          joinedAbove={joinedAbove}
          joinedBelow={joined(index, order[position + 1])}
        />
      </div>
    );
  };
  return (
    <div className="flex flex-col gap-3">
      {items.length === 0 && firstExercise && !(planRemaining && planRemaining.count > 0) ? (
        firstExercise
      ) : items.length === 0 ? (
        <div
          className="flex flex-col items-center py-12 px-4 text-center rounded-2xl"
          style={{ background: "var(--gg-surface)", border: "1px dashed var(--gg-border)" }}
        >
          <p className="text-[15px] font-bold mb-1" style={{ color: "var(--gg-text)" }}>
            Ten trening jest jeszcze pusty
          </p>
          {!isCompleted && planRemaining && planRemaining.count > 0 && (
            <>
              <p className="text-[13px] mb-2" style={{ color: "var(--gg-text-muted)" }}>
                Jak dodać ćwiczenia z planu?
              </p>
              <div data-tour="add" className="flex flex-col gap-2 mt-2 w-full max-w-[280px]">
                {canAddAllFromPlan(items.length, planRemaining.count, !!isCompleted) && (
                  <Button onClick={onAddAllFromPlan}>Dodaj wszystkie ({planRemaining.count})</Button>
                )}
                <Button variant="secondary" onClick={onAddNextFromPlan}>
                  Po kolei
                </Button>
                {planRemaining.nextName && (
                  <p className="text-[13px] m-0" style={{ color: "var(--gg-text-muted)" }}>
                    Pierwsze: {planRemaining.nextName}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      ) : (
        order.flatMap((index, position) => {
          const label = labels[index];
          if (label?.endsWith("2")) return []; // drawn inside the frame of its first exercise
          const banner = (under: boolean) => (under ? [<div key="plan-banner">{planBanner!.node}</div>] : []);
          if (!label) return [renderCard(index, position), ...banner(bannerUnder(index))];
          const item = visibleItems[index]!;
          return [
            <div key={clientKey(item)} hidden={offScreen(index, order[position + 1]!)} className={paged ? "gg-exercise-page" : undefined}>
            <SupersetFrame
              label={isPlanSuperset(planItems, item.supersetGroup) ? "⇄ ZALECANA SUPERSERIA" : "⇄ SUPERSERIA"}
              testId={`workout-superset-frame-${item.id}`}
            >
              <div className="flex flex-col gap-3 pb-3">
                {renderCard(index, position)}
                {renderCard(order[position + 1]!, position + 1)}
              </div>
            </SupersetFrame>
            </div>,
            ...banner(bannerUnder(index) || bannerUnder(order[position + 1]!)),
          ];
        })
      )}
    </div>
  );
}
