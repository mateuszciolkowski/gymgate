import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useData, useWorkoutData, WorkoutNotFoundError } from "@/contexts/data";
import { computePreviousSets } from "@/utils/previousSets";
import { ExerciseSelectionModal } from "@/features/exercises";
import { WorkoutTopBar } from "./WorkoutTopBar";
import { WorkoutTimerCard } from "./WorkoutTimerCard";
import { WorkoutSummaryCard } from "./WorkoutSummaryCard";
import { PlanBanner } from "./PlanBanner";
import { WorkoutActionBar } from "./WorkoutActionBar";
import { WorkoutExerciseList } from "./WorkoutExerciseList";
import { WorkoutEditModal } from "./WorkoutEditModal";
import { WorkoutNotesModal } from "./WorkoutNotesModal";
import { PlanChecklistModal } from "./PlanChecklistModal";
import { WorkoutSummaryModal } from "./WorkoutSummaryModal";
import { computeWorkoutSummary, type WorkoutSummary } from "@/utils/workoutSummary";
import { useWorkoutTimer } from "./useWorkoutTimer";
import { useWorkoutPlan } from "./useWorkoutPlan";
import { useWorkoutSetHandlers } from "./useWorkoutSetHandlers";
import { UndoToast } from "./UndoToast";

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
  const [summary, setSummary] = useState<WorkoutSummary | null>(null);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);

  const { deleteWorkout, stats: allStats, workouts, plans, skipPlanExercise } = useData();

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
  const { activePlan, nextFromPlan, planProgress } = useWorkoutPlan(workout, plans);
  const {
    pendingSetDelete,
    undoDeleteSet,
    handleAddSet,
    handleDeleteSet,
    handleUpdateSet,
    handleDeleteExercise,
  } = useWorkoutSetHandlers({ workoutRef, onBack, addSet, updateSet, deleteSet, deleteExercise });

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
    if (confirm("Czy na pewno chcesz usunąć ten trening? Tej operacji nie można cofnąć.")) {
      try {
        await deleteWorkout(workoutId);
        onBack();
      } catch (error) {
        if (error instanceof WorkoutNotFoundError) {
          onBack();
          return;
        }
        alert("Nie udało się usunąć treningu");
      }
    }
  };

  const handleCompleteWorkout = async () => {
    if (workout.items.length === 0) {
      alert("Dodaj przynajmniej jedno ćwiczenie przed zakończeniem treningu.");
      return;
    }
    const emptyExercise = workout.items.find((item) => item.sets.length === 0);
    if (emptyExercise) {
      alert(`Ćwiczenie "${emptyExercise.exercise.name}" nie ma żadnych serii. Dodaj serię lub usuń to ćwiczenie.`);
      return;
    }
    try {
      const finished = computeWorkoutSummary(workout.items, elapsed);
      await completeWorkout(elapsed);
      setSummary(finished); // "Gotowe" then goes back, where completion used to go
    } catch (error) {
      if (error instanceof WorkoutNotFoundError) {
        onBack();
        return;
      }
      alert("Nie udało się zapisać treningu");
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
          onDelete={handleDeleteWorkout}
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

        <WorkoutActionBar
          isCompleted={isCompleted}
          isEditMode={isEditMode}
          onAddExercise={() => setIsExerciseModalOpen(true)}
          onComplete={handleCompleteWorkout}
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
          onToggleExpand={handleToggleExpand}
          onUpdateSet={handleUpdateSet}
          onDeleteSet={handleDeleteSet}
          onAddSet={handleAddSet}
          onDeleteExercise={handleDeleteExercise}
          onUpdateExerciseNotes={updateExerciseNotes}
        />
      </div>

      {pendingSetDelete && <UndoToast message="Usunięto serię" onUndo={undoDeleteSet} />}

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
      <WorkoutSummaryModal summary={summary} onClose={onBack} />
    </>
  );
}
