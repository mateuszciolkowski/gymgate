import { useState } from "react";
import { WorkoutNotFoundError } from "@/contexts/data";
import type { Workout, WorkoutPlan } from "@/types";
import { showToast } from "@/utils/toast";
import { computeWorkoutSummary, planResult, summaryRecords, type RecordPlace, type WorkoutSummary } from "@/utils/workoutSummary";
import { saveOpenNotes } from "./openNotes";
import { prepareCompletion, withoutPendingSet, type PendingSetDelete } from "./useUndoableSetDelete";

interface Params {
  workout: Workout | null | undefined;
  elapsed: number;
  workouts: Workout[];
  place: RecordPlace;
  /** The plan the workout was started from. */
  plan?: WorkoutPlan;
  pendingSetDelete: PendingSetDelete | null;
  flushPendingSetDelete: () => void;
  completeWorkout: (durationSeconds?: number) => Promise<unknown>;
  reopenWorkout: () => Promise<unknown>;
  deleteExercise: (itemId: string) => Promise<unknown>;
  onBack: () => void;
}

/**
 * "Zakończ trening": the empty-exercises check (#202) or the question about the rest of the plan (ADR 089), completion,
 * the summary and the way back from it; a vanished workout sends the user back.
 */
export function useWorkoutCompletion({
  workout,
  elapsed,
  workouts,
  place,
  plan,
  pendingSetDelete,
  flushPendingSetDelete,
  completeWorkout,
  reopenWorkout,
  deleteExercise,
  onBack,
}: Params) {
  const [summary, setSummary] = useState<WorkoutSummary | null>(null);
  const [emptyExercises, setEmptyExercises] = useState<{ id: string; name: string }[] | null>(null);
  const [question, setQuestion] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [reopening, setReopening] = useState(false);

  const finishWorkout = async (items: Workout["items"]) => {
    try {
      const finished = computeWorkoutSummary(items, elapsed);
      finished.comparisons = workout ? summaryRecords(finished.exercises, { ...workout, items }, workouts, place) : {};
      finished.plan = planResult(plan, items);
      await saveOpenNotes(); // before the completion: it copies the notes to the next workout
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

  /** `left`: what is still to do in the plan; asked first, unless the sheet with the empty exercises asks already. */
  const handleCompleteWorkout = async (left: string | null = null) => {
    setQuestion(null);
    if (!workout) return;
    if (left && prepareCompletion(workout.items, pendingSetDelete, () => {}).ok) {
      setQuestion(left);
      return;
    }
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
    if (!emptyExercises || !workout) return;
    const ids = new Set(emptyExercises.map((e) => e.id));
    setFinishing(true);
    try {
      flushPendingSetDelete();
      for (const id of ids) await deleteExercise(id);
      setEmptyExercises(null);
      await finishWorkout(withoutPendingSet(workout.items, pendingSetDelete).filter((i) => i.sets.length > 0)); // by sets, not id: a sync meanwhile changes temp ids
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

  const handleReopen = async () => {
    setReopening(true);
    try {
      await reopenWorkout();
      setSummary(null);
    } catch (error) {
      if (error instanceof WorkoutNotFoundError) onBack();
      else showToast("Nie udało się wrócić do treningu");
    } finally {
      setReopening(false);
    }
  };

  return {
    summary,
    question,
    closeQuestion: () => setQuestion(null),
    reopening,
    handleReopen,
    emptyExercises,
    finishing,
    closeEmptyExercises: () => setEmptyExercises(null),
    handleCompleteWorkout,
    handleRemoveEmptyAndComplete,
  };
}
