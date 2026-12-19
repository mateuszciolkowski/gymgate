import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useData, useWorkoutData, WorkoutNotFoundError } from "@/contexts/data";
import { ExerciseSelectionModal } from "@/features/exercises";
import { WorkoutTopBar } from "./WorkoutTopBar";
import { WorkoutOverview } from "./WorkoutOverview";
import { WorkoutActionBar } from "./WorkoutActionBar";
import { WorkoutExerciseList } from "./WorkoutExerciseList";
import { WorkoutEditModal } from "./WorkoutEditModal";
import { WorkoutNotesModal } from "./WorkoutNotesModal";
import { PlanChecklistModal } from "./PlanChecklistModal";
import { WorkoutSummaryModal } from "./WorkoutSummaryModal";
import { useWorkoutTimer } from "./useWorkoutTimer";
import { useWorkoutPlan } from "./useWorkoutPlan";
import { remainingPlanExerciseIds } from "@/utils/planChecklist";
import { useWorkoutSetHandlers } from "./useWorkoutSetHandlers";
import { useWorkoutCompletion } from "./useWorkoutCompletion";
import { useWorkoutHistory } from "./useWorkoutHistory";
import { ConfirmModal } from "@/components/ui";
import { showToast } from "@/utils/toast";
import { UndoToast } from "./UndoToast";
import { EmptyExercisesModal } from "./EmptyExercisesModal";
import { useBodyWeight } from "@/features/bodyWeight/useBodyWeight";
import { weightOn } from "@/utils/bodyWeight";
import { exercisesToAdd, supersetCandidates, unlinkSuperset } from "@/utils/superset";
import { SupersetDialog } from "./SupersetDialog";

interface WorkoutDetailScreenProps {
  workoutId: string;
  onBack: () => void;
  onCreateNewExercise?: () => void;
  pendingExerciseId?: string | null;
  onExerciseAdded?: () => void;
}

export function WorkoutDetailScreen({
  workoutId,
  onBack,
  onCreateNewExercise,
  pendingExerciseId,
  onExerciseAdded,
}: WorkoutDetailScreenProps) {
  const [isExerciseModalOpen, setIsExerciseModalOpen] = useState(false);
  const [isWorkoutEditModalOpen, setIsWorkoutEditModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isWorkoutNotesModalOpen, setIsWorkoutNotesModalOpen] = useState(false);
  const [isPlanChecklistOpen, setIsPlanChecklistOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);

  const { deleteWorkout, stats: allStats, workouts, plans, exercises, skipPlanExercise } = useData();
  const bodyWeight = useBodyWeight();
  const bodyKgToday = weightOn(bodyWeight.log, bodyWeight.today)?.kg ?? null;

  const {
    workout,
    loading,
    error,
    addExercise,
    addSet,
    updateSet,
    deleteSet,
    deleteExercise,
    updateExerciseNotes,
    setItemsSuperset,
    updateWorkout,
    completeWorkout,
  } = useWorkoutData(workoutId);

  const workoutRef = useRef(workout);
  workoutRef.current = workout;

  // Seconds elapsed since the workout was created
  const elapsed = useWorkoutTimer(workout);
  const { activePlan, nextFromPlan, planProgress, swapOptionsByExerciseId } = useWorkoutPlan(workout, plans, exercises);
  const remainingFromPlanCount = planProgress ? planProgress.total - planProgress.done : 0;
  const entriesFor = useCallback(
    (exerciseId: string, inWorkout: string[]) => exercisesToAdd(activePlan?.items, exerciseId, inWorkout),
    [activePlan],
  );
  const {
    pendingSetDelete,
    undoDeleteSet,
    flushPendingSetDelete,
    handleAddSet,
    handleDeleteSet,
    handleUpdateSet,
    handleDeleteExercise,
    handleSwapExercise,
  } = useWorkoutSetHandlers({ workoutRef, workoutId, onBack, addSet, updateSet, deleteSet, deleteExercise, addExercise, entriesFor });
  const { summary, emptyExercises, finishing, closeEmptyExercises, handleCompleteWorkout, handleRemoveEmptyAndComplete } =
    useWorkoutCompletion({
      workout,
      workoutId,
      elapsed,
      workouts,
      pendingSetDelete,
      flushPendingSetDelete,
      completeWorkout,
      deleteExercise,
      onBack,
    });

  // Adds the exercise and, when the plan pairs it, its partner right after it with the same group (#341).
  const addWithPartner = useCallback(
    async (exerciseId: string, present: Set<string>) => {
      for (const entry of entriesFor(exerciseId, [...present])) {
        await addExercise(entry.supersetGroup ? entry : { exerciseId: entry.exerciseId });
        present.add(entry.exerciseId);
      }
    },
    [addExercise, entriesFor],
  );

  const handleAddFromPlan = useCallback(
    (exerciseId: string) => {
      const current = workoutRef.current;
      if (!current) return;
      addWithPartner(exerciseId, new Set(current.items.map((i) => i.exerciseId))).catch((error) => {
        if (error instanceof WorkoutNotFoundError) {
          onBack();
        }
      });
    },
    [addWithPartner, onBack],
  );

  // "Dodaj wszystkie": the remaining plan exercises one after another, in plan order, through the same path as one (skipped ones stay out).
  // A partner added with its pair is not added again.
  const handleAddAllFromPlan = useCallback(async () => {
    const current = workoutRef.current;
    if (!current || !activePlan) return;
    const present = new Set(current.items.map((i) => i.exerciseId));
    const ids = remainingPlanExerciseIds(activePlan, [...present], current.skippedPlanExerciseIds ?? []);
    try {
      for (const exerciseId of ids) {
        if (present.has(exerciseId)) continue;
        await addWithPartner(exerciseId, present);
      }
    } catch (error) {
      if (error instanceof WorkoutNotFoundError) onBack();
    }
  }, [activePlan, addWithPartner, onBack]);

  const handleAddExercise = useCallback(
    (exerciseId: string) => {
      if (!workoutRef.current) return;
      handleAddFromPlan(exerciseId);
      setIsExerciseModalOpen(false);
    },
    [handleAddFromPlan],
  );

  const handleSkipPlanExercise = useCallback(
    async (exerciseId: string) => {
      try {
        await skipPlanExercise(workoutId, exerciseId);
      } catch {
        // silent — optimistic already applied
      }
    },
    [skipPlanExercise, workoutId],
  );

  useEffect(() => {
    if (pendingExerciseId && workout && onExerciseAdded) {
      handleAddExercise(pendingExerciseId);
      onExerciseAdded();
    }
  }, [pendingExerciseId, workout, onExerciseAdded, handleAddExercise]);

  useEffect(() => {
    if (!loading && !workout) onBack();
  }, [loading, workout, onBack]);

  const { latestSetsByExerciseId, previousSetsByExerciseId, historyByExerciseId, machineByItemId } = useWorkoutHistory(workouts, workoutId, workout);
  const orderedWorkoutItems = useMemo(
    () => (workout ? [...workout.items].sort((a, b) => a.orderInWorkout - b.orderInWorkout) : []),
    [workout?.items],
  );

  // Superset (#341): a pair made here lives on the two workout items only; the plan is never written.
  const [supersetForId, setSupersetForId] = useState<string | null>(null);
  const [supersetPickerFor, setSupersetPickerFor] = useState<string | null>(null);
  const failSuperset = useCallback(
    (error: unknown) => {
      if (error instanceof WorkoutNotFoundError) onBack();
      else showToast("Nie udało się zapisać zmian");
    },
    [onBack],
  );
  const handleUnlinkSuperset = useCallback(
    (itemId: string) => {
      const before = orderedWorkoutItems.map((i) => i.supersetGroup ?? null);
      const after = unlinkSuperset(before, orderedWorkoutItems.findIndex((i) => i.id === itemId));
      const changes = orderedWorkoutItems.flatMap((item, i) => (after[i] !== before[i] ? [{ itemId: item.id, supersetGroup: after[i] ?? null }] : []));
      if (changes.length > 0) setItemsSuperset(changes).catch(failSuperset);
    },
    [orderedWorkoutItems, setItemsSuperset, failSuperset],
  );
  const pairWithItem = (otherId: string) => {
    const id = supersetForId;
    setSupersetForId(null);
    if (!id) return;
    const group = crypto.randomUUID();
    setItemsSuperset([{ itemId: id, supersetGroup: group }, { itemId: otherId, supersetGroup: group }]).catch(failSuperset);
  };
  // A plan or a new exercise: added with the new group, the current item gets it too.
  const pairWithNewExercise = (exerciseId: string) => {
    const id = supersetForId ?? supersetPickerFor;
    setSupersetForId(null);
    setSupersetPickerFor(null);
    if (!id) return;
    const group = crypto.randomUUID();
    setItemsSuperset([{ itemId: id, supersetGroup: group }])
      .then(() => addExercise({ exerciseId, supersetGroup: group }))
      .catch(failSuperset);
  };

  const handleToggleExpand = useCallback((itemId: string) => {
    setExpandedItemId((prev) => (prev === itemId ? null : itemId));
  }, []);

  if (loading) {
    return (
      <div className="px-5 pt-6 screen-enter">
        <div className="flex items-center justify-center h-64">
          <div
            className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin"
            style={{ borderColor: "var(--gg-a1)", borderTopColor: "transparent" }}
          />
        </div>
      </div>
    );
  }

  if (error || !workout) {
    return (
      <div className="px-5 pt-6">
        <p style={{ color: "var(--gg-error)" }}>Nie udało się załadować treningu</p>
      </div>
    );
  }

  const isCompleted = workout.status === "COMPLETED";

  // Details and notes modals: a vanished workout sends the user back.
  const saveWorkout = async (data: Parameters<typeof updateWorkout>[0]) => {
    try {
      await updateWorkout(data);
    } catch (err) {
      if (err instanceof WorkoutNotFoundError) {
        onBack();
        return;
      }
      throw err;
    }
  };

  const handleDeleteWorkout = async () => {
    setConfirmDelete(false);
    undoDeleteSet(); // a delete still waiting for "Cofnij" goes with the workout
    try {
      await deleteWorkout(workoutId);
      onBack();
    } catch (error) {
      if (error instanceof WorkoutNotFoundError) {
        onBack();
        return;
      }
      showToast("Nie udało się usunąć treningu");
    }
  };

  return (
    <>
      <div className="px-4 sm:px-5 pt-4 screen-enter">
        <WorkoutTopBar
          workoutName={workout.workoutName}
          workoutDate={workout.workoutDate}
          isCompleted={isCompleted}
          isEditMode={isEditMode}
          onBack={onBack}
          onOpenDetails={() => setIsWorkoutEditModalOpen(true)}
          onToggleEditMode={() => setIsEditMode((v) => !v)}
          onDelete={() => setConfirmDelete(true)}
        />

        <WorkoutOverview
          workout={workout}
          elapsed={elapsed}
          hasPlan={!!activePlan}
          planProgress={planProgress}
          nextFromPlan={nextFromPlan}
          onOpenNotes={() => setIsWorkoutNotesModalOpen(true)}
          onOpenPlanChecklist={() => setIsPlanChecklistOpen(true)}
          onAddFromPlan={handleAddFromPlan}
          onSkipPlanExercise={handleSkipPlanExercise}
          remainingFromPlan={remainingFromPlanCount}
          onAddAllFromPlan={handleAddAllFromPlan}
        />

        <WorkoutExerciseList
          items={orderedWorkoutItems}
          pendingSetDelete={pendingSetDelete}
          isCompleted={isCompleted}
          isEditMode={isEditMode}
          expandedItemId={expandedItemId}
          allStats={allStats}
          latestSetsByExerciseId={latestSetsByExerciseId}
          previousSetsByExerciseId={previousSetsByExerciseId}
          historyByExerciseId={historyByExerciseId}
          machineByItemId={machineByItemId}
          swapOptionsByExerciseId={swapOptionsByExerciseId}
          onSwapExercise={handleSwapExercise}
          bodyKgToday={bodyKgToday}
          onToggleExpand={handleToggleExpand}
          onUpdateSet={handleUpdateSet}
          onDeleteSet={handleDeleteSet}
          onAddSet={handleAddSet}
          onDeleteExercise={handleDeleteExercise}
          onUpdateExerciseNotes={updateExerciseNotes}
          onOpenSuperset={setSupersetForId}
          onUnlinkSuperset={handleUnlinkSuperset}
          planItems={activePlan?.items}
          planRemaining={activePlan ? { count: remainingFromPlanCount, nextName: nextFromPlan?.exercise.name ?? null } : undefined}
          onAddNextFromPlan={() => nextFromPlan && handleAddFromPlan(nextFromPlan.exerciseId)}
          onAddAllFromPlan={handleAddAllFromPlan}
        />
        {isCompleted && (
          <WorkoutActionBar isCompleted isEditMode={isEditMode} onAddExercise={() => setIsExerciseModalOpen(true)} onComplete={handleCompleteWorkout} />
        )}
      </div>

      {/* Outside the animated screen div (its transform would become the bar's containing block). */}
      {!isCompleted && (
        <WorkoutActionBar isCompleted={false} workoutId={workoutId} isEditMode={isEditMode} onAddExercise={() => setIsExerciseModalOpen(true)} onComplete={handleCompleteWorkout} />
      )}

      <ConfirmModal
        title="Usunąć trening?"
        message={confirmDelete ? "Zniknie razem z ćwiczeniami i seriami. Tej operacji nie można cofnąć." : null}
        confirmLabel="Usuń"
        onConfirm={() => void handleDeleteWorkout()}
        onClose={() => setConfirmDelete(false)}
      />
      {pendingSetDelete && <UndoToast message={pendingSetDelete.setId === null ? "Usunięto ćwiczenie" : "Usunięto serię"} onUndo={undoDeleteSet} />}

      {isExerciseModalOpen && (
        <ExerciseSelectionModal
          onClose={() => setIsExerciseModalOpen(false)}
          onSelectExercise={handleAddExercise}
          existingExerciseIds={workout.items.map((item) => item.exerciseId)}
          onCreateNewExercise={onCreateNewExercise}
        />
      )}

      {(() => {
        const current = supersetForId ? orderedWorkoutItems.find((i) => i.id === supersetForId) : undefined;
        const currentIndex = current ? orderedWorkoutItems.indexOf(current) : -1;
        const inWorkout = workout.items.map((i) => i.exerciseId);
        const planChoices = activePlan
          ? remainingPlanExerciseIds(activePlan, inWorkout, workout.skippedPlanExerciseIds ?? []).flatMap((id) => {
              const name = activePlan.items.find((i) => i.exerciseId === id)?.exercise.name;
              return name ? [{ exerciseId: id, name }] : [];
            })
          : [];
        return (
          <SupersetDialog
            isOpen={!!current}
            exerciseName={current?.exercise.name ?? ""}
            workoutChoices={supersetCandidates(orderedWorkoutItems, currentIndex).map((i) => ({ itemId: orderedWorkoutItems[i]!.id, name: orderedWorkoutItems[i]!.exercise.name }))}
            planName={activePlan?.name ?? null}
            planChoices={planChoices}
            onPickItem={pairWithItem}
            onPickPlanExercise={pairWithNewExercise}
            onAddNew={() => { setSupersetPickerFor(supersetForId); setSupersetForId(null); }}
            onClose={() => setSupersetForId(null)}
          />
        );
      })()}
      {supersetPickerFor && (
        <ExerciseSelectionModal
          onClose={() => setSupersetPickerFor(null)}
          onSelectExercise={pairWithNewExercise}
          existingExerciseIds={workout.items.map((item) => item.exerciseId)}
          onCreateNewExercise={onCreateNewExercise}
        />
      )}

      <WorkoutEditModal
        isOpen={isWorkoutEditModalOpen}
        onClose={() => setIsWorkoutEditModalOpen(false)}
        isCompleted={isCompleted}
        initialData={workout}
        onSave={saveWorkout}
      />

      <PlanChecklistModal
        isOpen={isPlanChecklistOpen}
        plan={activePlan}
        addedExerciseIds={workout.items.map((i) => i.exerciseId)}
        skippedExerciseIds={workout.skippedPlanExerciseIds ?? []}
        onClose={() => setIsPlanChecklistOpen(false)}
        onAdd={handleAddFromPlan}
        onAddAll={handleAddAllFromPlan}
      />
      <WorkoutNotesModal
        isOpen={isWorkoutNotesModalOpen}
        onClose={() => setIsWorkoutNotesModalOpen(false)}
        initialNotes={workout.workoutNotes}
        onSave={(notes) => saveWorkout({ workoutNotes: notes })}
      />
      <EmptyExercisesModal
        names={emptyExercises ? emptyExercises.map((e) => e.name) : null}
        busy={finishing}
        onConfirm={handleRemoveEmptyAndComplete}
        onClose={closeEmptyExercises}
      />
      <WorkoutSummaryModal summary={summary} onClose={onBack} />
    </>
  );
}
