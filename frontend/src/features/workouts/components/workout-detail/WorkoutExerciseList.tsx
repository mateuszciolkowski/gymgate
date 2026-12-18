import { withoutPendingSet, type PendingSetDelete } from "./useUndoableSetDelete";
import type { ComponentProps } from "react";
import { clientKey, type ExerciseStats, type WorkoutItem } from "@/types";
import type { ExerciseHistory } from "@/utils/progression";
import { Button } from "@/components/ui";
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
  allStats: ExerciseStats[];
  latestSetsByExerciseId: Map<string, string>;
  previousSetsByExerciseId: Map<string, CardProps["previousSets"]>;
  historyByExerciseId: Map<string, ExerciseHistory> | null;
  /** Machine of each machine-type item, by item id (#304). */
  machineByItemId?: Map<string, NonNullable<CardProps["machine"]>>;
  /** Plan swap choices per exercise id (#295); empty without a plan. */
  swapOptionsByExerciseId?: Map<string, NonNullable<CardProps["swapOptions"]>>;
  onSwapExercise?: CardProps["onSwap"];
  bodyKgToday?: CardProps["bodyKgToday"];
  onToggleExpand: CardProps["onToggleExpand"];
  onUpdateSet: CardProps["onUpdateSet"];
  onDeleteSet: CardProps["onDeleteSet"];
  onAddSet: CardProps["onAddSet"];
  onDeleteExercise: CardProps["onDeleteExercise"];
  onUpdateExerciseNotes: CardProps["onUpdateExerciseNotes"];
  /** Plan exercises still to add; with a plan the empty state offers to add them. */
  planRemaining?: { count: number; nextName: string | null };
  onAddNextFromPlan?: () => void;
  onAddAllFromPlan?: () => void;
}

/** The exercise cards of the workout, or the empty state. */
export function WorkoutExerciseList({
  items,
  pendingSetDelete,
  isCompleted,
  isEditMode,
  expandedItemId,
  allStats,
  latestSetsByExerciseId,
  previousSetsByExerciseId,
  historyByExerciseId,
  machineByItemId,
  swapOptionsByExerciseId,
  onSwapExercise,
  bodyKgToday,
  onToggleExpand,
  onUpdateSet,
  onDeleteSet,
  onAddSet,
  onDeleteExercise,
  onUpdateExerciseNotes,
  planRemaining,
  onAddNextFromPlan,
  onAddAllFromPlan,
}: WorkoutExerciseListProps) {
  return (
    <div className="flex flex-col gap-3">
      {items.length === 0 ? (
        <div
          className="flex flex-col items-center py-12 px-4 text-center rounded-2xl"
          style={{ background: "var(--gg-surface)", border: "1px dashed var(--gg-border)" }}
        >
          <p className="text-[15px] font-bold mb-1" style={{ color: "var(--gg-text)" }}>
            Brak ćwiczeń w tej sesji
          </p>
          {!isCompleted && planRemaining && planRemaining.count > 0 && (
            <>
              {planRemaining.nextName && (
                <p className="text-[13px] mb-3" style={{ color: "var(--gg-text-muted)" }}>
                  Kolejne z planu: {planRemaining.nextName}
                </p>
              )}
              <div className="flex flex-col gap-2 w-full max-w-[280px]">
                {planRemaining.count > 1 && (
                  <Button onClick={onAddAllFromPlan}>Dodaj cały plan ({planRemaining.count})</Button>
                )}
                <Button variant="secondary" onClick={onAddNextFromPlan}>
                  Dodaj następne
                </Button>
              </div>
            </>
          )}
          {!isCompleted && !(planRemaining && planRemaining.count > 0) && (
            <p className="text-[13px]" style={{ color: "var(--gg-text-muted)" }}>
              Kliknij „Dodaj ćwiczenie” na dole ekranu
            </p>
          )}
        </div>
      ) : (
        withoutPendingSet(items, pendingSetDelete).map((item, index) => (
          <WorkoutItemCard
            key={clientKey(item)}
            item={item}
            exerciseNumber={index + 1}
            isCompleted={isCompleted}
            isEditMode={isCompleted && isEditMode}
            isExpanded={expandedItemId === clientKey(item)}
            stats={allStats.find((s) => s.exerciseId === item.exerciseId)}
            lastSetsSummary={latestSetsByExerciseId.get(item.exerciseId)}
            lastExerciseNote={item.previousNote ?? undefined}
            previousSets={previousSetsByExerciseId.get(item.exerciseId)}
            history={historyByExerciseId?.get(item.exerciseId)}
            machine={machineByItemId?.get(item.id)}
            swapOptions={swapOptionsByExerciseId?.get(item.exerciseId)}
            onSwap={onSwapExercise}
            bodyKgToday={bodyKgToday}
            onToggleExpand={onToggleExpand}
            onUpdateSet={onUpdateSet}
            onDeleteSet={onDeleteSet}
            onAddSet={onAddSet}
            onDeleteExercise={onDeleteExercise}
            onUpdateExerciseNotes={onUpdateExerciseNotes}
          />
        ))
      )}
    </div>
  );
}
