import { showToast } from "@/utils/toast";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useData, useWorkoutData, WorkoutNotFoundError } from "@/contexts/data";
import { computePreviousSets } from "@/utils/previousSets";
import { exerciseHistory } from "@/utils/progression";
import { ExerciseSelectionModal } from "@/features/exercises";
import { WorkoutTopBar } from "./WorkoutTopBar";
import { WorkoutTimerCard } from "./WorkoutTimerCard";
import { WorkoutSummaryCard } from "./WorkoutSummaryCard";
import { PlanBanner } from "./PlanBanner";
import { WorkoutActionBar } from "./WorkoutActionBar";
import { WorkoutMuscleMap } from "@/components/muscles/MuscleMap";
import { WorkoutExerciseList } from "./WorkoutExerciseList";
import { WorkoutEditModal } from "./WorkoutEditModal";
import { WorkoutNotesModal } from "./WorkoutNotesModal";
import { PlanChecklistModal } from "./PlanChecklistModal";
import { WorkoutSummaryModal } from "./WorkoutSummaryModal";
import { computeWorkoutSummary, summaryRecords, type WorkoutSummary } from "@/utils/workoutSummary";
import { useWorkoutTimer } from "./useWorkoutTimer";
import { useWorkoutPlan } from "./useWorkoutPlan";
import { useWorkoutSetHandlers } from "./useWorkoutSetHandlers";
import { ConfirmModal } from "@/components/ui";
import { UndoToast } from "./UndoToast";
import { prepareCompletion, withoutPendingSet } from "./useUndoableSetDelete";
import { EmptyExercisesModal } from "./EmptyExercisesModal";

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
  const [summary, setSummary] = useState<WorkoutSummary | null>(null);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [emptyExercises, setEmptyExercises] = useState<{ id: string; name: string }[] | null>(null);
  const [finishing, setFinishing] = useState(false);

  const { deleteWorkout, stats: allStats, workouts, plans, exercises, skipPlanExercise } = useData();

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
  const {
    pendingSetDelete,
    undoDeleteSet,
    flushPendingSetDelete,
    handleAddSet,
    handleDeleteSet,
    handleUpdateSet,
    handleDeleteExercise,
    handleSwapExercise,
  } = useWorkoutSetHandlers({ workoutRef, onBack, addSet, updateSet, deleteSet, deleteExercise, addExercise });

  const handleAddExercise = useCallback(
    (exerciseId: string) => {
      if (!workoutRef.current) return;
      addExercise({ exerciseId }).catch((error) => {
        if (error instanceof WorkoutNotFoundError) {
          onBack();
        }
      });
      setIsExerciseModalOpen(false);
    },
    [addExercise, onBack],
  );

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

  const { latestSetsByExerciseId, previousSetsByExerciseId } = useMemo(
    () => computePreviousSets(workouts, workoutId),
    [workouts, workoutId],
  );
  const draftDate = workout?.status === "DRAFT" ? workout.workoutDate : null;
  const historyByExerciseId = useMemo(
    () => (draftDate ? exerciseHistory(workouts, { id: workoutId, workoutDate: draftDate }) : null),
    [workouts, workoutId, draftDate],
  );

  const orderedWorkoutItems = useMemo(
    () =>
      workout
        ? [...workout.items].sort((a, b) => a.orderInWorkout - b.orderInWorkout)
        : [],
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

  const handleSaveWorkoutEditModal = async (data: {
    workoutName?: string;
    gymName?: string;
    gymId?: string | null;
    workoutDate: string;
    durationSeconds?: number;
  }) => {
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

  const handleSaveWorkoutNotesModal = async (notes: string) => {
    try {
      await updateWorkout({ workoutNotes: notes });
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

  const finishWorkout = async (items: typeof workout.items) => {
    try {
      const finished = computeWorkoutSummary(items, elapsed);
      finished.comparisons = summaryRecords(finished.exercises, workouts, workoutId);
      await completeWorkout(elapsed);
      setSummary(finished); // "Gotowe" then goes back, where completion used to go
    } catch (error) {
      if (error instanceof WorkoutNotFoundError) {
        onBack();
        return;
      }
      showToast("Nie udało się zapisać treningu");
    }
  };

  const handleCompleteWorkout = async () => {
    // The set in its undo window counts as deleted: check and summarise the post-delete state, commit the delete first.
    const ready = prepareCompletion(workout.items, pendingSetDelete, flushPendingSetDelete);
    if (!ready.ok) {
      // Only some exercises lack sets (#202): offer to drop them instead of a dead end.
      if (ready.empty.length > 0) setEmptyExercises(ready.empty);
      else showToast(ready.problem);
      return;
    }
    await finishWorkout(ready.items);
  };

  // "Usuń puste i zakończ" (#202): the normal exercise delete for each empty item, then the usual completion.
  const handleRemoveEmptyAndComplete = async () => {
    if (!emptyExercises) return;
    const ids = new Set(emptyExercises.map((e) => e.id));
    setFinishing(true);
    try {
      flushPendingSetDelete();
      for (const id of ids) await deleteExercise(id);
      setEmptyExercises(null);
      await finishWorkout(withoutPendingSet(workout.items, pendingSetDelete).filter((i) => !ids.has(i.id)));
    } catch (error) {
      setEmptyExercises(null);
      if (error instanceof WorkoutNotFoundError) {
        onBack();
        return;
      }
      showToast("Nie udało się usunąć ćwiczeń");
    } finally {
      setFinishing(false);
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

        {/* Workout header card */}
        {!isCompleted ? (
          <>
            <WorkoutTimerCard
              workout={workout}
              elapsed={elapsed}
              planProgress={planProgress}
              onOpenNotes={() => setIsWorkoutNotesModalOpen(true)}
              onOpenPlanChecklist={() => setIsPlanChecklistOpen(true)}
            />
            {activePlan && (
              <PlanBanner next={nextFromPlan} onAdd={handleAddFromPlan} onSkip={handleSkipPlanExercise} />
            )}
          </>
        ) : (
          <WorkoutSummaryCard workout={workout} onOpenNotes={() => setIsWorkoutNotesModalOpen(true)} />
        )}

        {/* Not while training: the owner wants the screen free of it (D-58). */}
        {isCompleted && <WorkoutMuscleMap items={workout.items} />}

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
          swapOptionsByExerciseId={swapOptionsByExerciseId}
          onSwapExercise={handleSwapExercise}
          onToggleExpand={handleToggleExpand}
          onUpdateSet={handleUpdateSet}
          onDeleteSet={handleDeleteSet}
          onAddSet={handleAddSet}
          onDeleteExercise={handleDeleteExercise}
          onUpdateExerciseNotes={updateExerciseNotes}
        />
        {isCompleted && (
          <WorkoutActionBar isCompleted isEditMode={isEditMode} onAddExercise={() => setIsExerciseModalOpen(true)} onComplete={handleCompleteWorkout} />
        )}
      </div>

      {/* Outside the animated screen div (its transform would become the bar's containing block). */}
      {!isCompleted && (
        <WorkoutActionBar isCompleted={false} isEditMode={isEditMode} onAddExercise={() => setIsExerciseModalOpen(true)} onComplete={handleCompleteWorkout} />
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

      {/* Workout details edit modal */}
      <WorkoutEditModal
        isOpen={isWorkoutEditModalOpen}
        onClose={() => setIsWorkoutEditModalOpen(false)}
        isCompleted={isCompleted}
        initialData={workout}
        onSave={handleSaveWorkoutEditModal}
      />

      {/* Workout notes modal */}
      <PlanChecklistModal
        isOpen={isPlanChecklistOpen}
        plan={activePlan}
        addedExerciseIds={workout.items.map((i) => i.exerciseId)}
        skippedExerciseIds={workout.skippedPlanExerciseIds ?? []}
        onClose={() => setIsPlanChecklistOpen(false)}
        onAdd={handleAddFromPlan}
      />
      <WorkoutNotesModal
        isOpen={isWorkoutNotesModalOpen}
        onClose={() => setIsWorkoutNotesModalOpen(false)}
        initialNotes={workout.workoutNotes}
        onSave={handleSaveWorkoutNotesModal}
      />
      <EmptyExercisesModal
        names={emptyExercises ? emptyExercises.map((e) => e.name) : null}
        busy={finishing}
        onConfirm={handleRemoveEmptyAndComplete}
        onClose={() => setEmptyExercises(null)}
      />
      <WorkoutSummaryModal summary={summary} onClose={onBack} />
    </>
  );
}
