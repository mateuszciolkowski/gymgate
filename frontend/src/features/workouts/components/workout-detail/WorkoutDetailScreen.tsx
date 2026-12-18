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
    updateWorkout,
    completeWorkout,
  } = useWorkoutData(workoutId);

  const workoutRef = useRef(workout);
  workoutRef.current = workout;

  // Seconds elapsed since the workout was created
  const elapsed = useWorkoutTimer(workout);
  const { activePlan, nextFromPlan, planProgress, swapOptionsByExerciseId } = useWorkoutPlan(workout, plans, exercises);
  const remainingFromPlanCount = planProgress ? planProgress.total - planProgress.done : 0;
  const {
    pendingSetDelete,
    undoDeleteSet,
    flushPendingSetDelete,
    handleAddSet,
    handleDeleteSet,
    handleUpdateSet,
    handleDeleteExercise,
    handleSwapExercise,
  } = useWorkoutSetHandlers({ workoutRef, workoutId, onBack, addSet, updateSet, deleteSet, deleteExercise, addExercise });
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

  const handleAddFromPlan = useCallback(
    (exerciseId: string) => {
      if (!workoutRef.current) return;
      addExercise({ exerciseId }).catch((error) => {
        if (error instanceof WorkoutNotFoundError) {
          onBack();
        }
      });
    },
    [addExercise, onBack],
  );

  // "Dodaj wszystkie": the remaining plan exercises one after another, in plan order, through the same path as one (skipped ones stay out).
  const handleAddAllFromPlan = useCallback(async () => {
    const current = workoutRef.current;
    if (!current || !activePlan) return;
    const ids = remainingPlanExerciseIds(activePlan, current.items.map((i) => i.exerciseId), current.skippedPlanExerciseIds ?? []);
    try {
      for (const exerciseId of ids) await addExercise({ exerciseId });
    } catch (error) {
      if (error instanceof WorkoutNotFoundError) onBack();
    }
  }, [activePlan, addExercise, onBack]);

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
