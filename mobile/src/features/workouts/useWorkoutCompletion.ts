import { useState, type RefObject } from "react";
import { completeWorkout, deleteItem, listWorkouts, reopenWorkout } from "@/db/repositories";
import type { Workout, WorkoutItem, WorkoutPlan } from "@/domain/types";
import { computeWorkoutElapsed } from "@/domain/workoutTimer";
import { computeWorkoutSummary, planResult, summaryRecords, type WorkoutSummary } from "@/domain/workoutSummary";
import { useAction, useDb } from "@/providers";
import { getClockOffset } from "@/sync/clock";
import { showToast, successHaptic } from "@/ui";
import { readRecordPlace } from "./machineContext";
import { saveOpenNotes } from "./openNotes";
import { prepareCompletion, type PendingDelete } from "./useUndoableSetDelete";

interface Params {
  id: string;
  workout: Workout | null;
  /** The visible items (sorted, without the one waiting for "Cofnij"). */
  items: WorkoutItem[];
  /** The plan the workout was started from. */
  plan: Pick<WorkoutPlan, "items"> | null;
  pendingDelete: PendingDelete | null;
  flushPendingSetDelete: () => void;
  /** Set once the screen is about to leave, so the "workout vanished" effect does not redirect. */
  leavingRef: RefObject<boolean>;
}

/**
 * "Zakończ trening": the empty-exercises check (#202) or the question about the rest of the plan (ADR 089), completion,
 * the summary and the way back from it (PWA useWorkoutCompletion).
 */
export function useWorkoutCompletion({ id, workout, items, plan, pendingDelete, flushPendingSetDelete, leavingRef }: Params) {
  const act = useAction();
  const { db } = useDb();
  const [summary, setSummary] = useState<WorkoutSummary | null>(null);
  const [emptyExercises, setEmptyExercises] = useState<{ id: string; name: string }[] | null>(null);

  const [question, setQuestion] = useState<string | null>(null);

  const complete = (summaryItems: WorkoutItem[]) => {
    if (!workout) return;
    try {
      const elapsed = computeWorkoutElapsed(workout, Date.now() + getClockOffset(db)).elapsed;
      const finished = computeWorkoutSummary(summaryItems, elapsed);
      const done = listWorkouts(db, { status: "COMPLETED" });
      finished.comparisons = summaryRecords(finished.exercises, { ...workout, items: summaryItems }, done, readRecordPlace(db, done));
      finished.plan = planResult(plan, summaryItems);
      saveOpenNotes(); // before the completion: it copies the notes to the next workout
      act((ctx) => completeWorkout(ctx, id, elapsed));
      successHaptic();
      // The summary (from the local data) shows first; "Gotowe" goes back where finishing used to go.
      leavingRef.current = true;
      setSummary(finished);
    } catch {
      showToast("Nie udało się zapisać treningu");
    }
  };

  /** `left`: what is still to do in the plan; asked first, unless the sheet with the empty exercises asks already. */
  const finish = (left: string | null = null) => {
    setQuestion(null);
    if (!workout) return;
    if (left && prepareCompletion(workout.items, pendingDelete, () => {}).ok) {
      setQuestion(left);
      return;
    }
    // The set in its undo window counts as deleted: check and summarise the post-delete state, commit the delete first.
    const ready = prepareCompletion(workout.items, pendingDelete, flushPendingSetDelete);
    if (!ready.ok) {
      // Only some exercises lack sets (#202): offer to drop them instead of a dead end.
      if (ready.empty.length > 0) setEmptyExercises(ready.empty);
      else showToast(ready.problem);
      return;
    }
    complete(ready.items);
  };

  // "Usuń puste i zakończ" (#202): the normal item delete for each empty item, then the usual completion.
  const removeEmptyAndFinish = () => {
    if (!emptyExercises) return;
    const ids = new Set(emptyExercises.map((e) => e.id));
    setEmptyExercises(null);
    try {
      flushPendingSetDelete();
      for (const itemId of ids) act((ctx) => deleteItem(ctx, itemId));
    } catch {
      showToast("Nie udało się usunąć ćwiczeń");
      return;
    }
    complete(items.filter((i) => !ids.has(i.id)));
  };

  const reopen = () => {
    try {
      act((ctx) => reopenWorkout(ctx, id));
      leavingRef.current = false;
      setSummary(null);
    } catch {
      showToast("Nie udało się wrócić do treningu");
    }
  };

  return { summary, question, closeQuestion: () => setQuestion(null), reopen, emptyExercises, closeEmptyExercises: () => setEmptyExercises(null), finish, removeEmptyAndFinish };
}
