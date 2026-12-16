import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Keyboard, StyleSheet, useWindowDimensions, View } from "react-native";
import { KeyboardAwareScrollView, type KeyboardAwareScrollViewRef } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  addItem,
  addSet,
  completeWorkout,
  deleteItem,
  deleteSet,
  deleteWorkout,
  listWorkouts,
  skipPlanExercise,
  swapItem,
  updateItemNotes,
  updateSet,
  updateWorkout,
} from "@/db/repositories";
import { nextFromPlan, remainingFromPlan } from "@/domain/planNext";
import { useAction, useDb } from "@/providers";
import { computeWorkoutElapsed } from "@/domain/workoutTimer";
import { computeWorkoutSummary, summaryRecords, type WorkoutSummary } from "@/domain/workoutSummary";
import { getClockOffset } from "@/sync/clock";
import { useTheme } from "@/theme";
import { loadBodyGender } from "@/features/settings/progressionStore";
import { ConfirmModal, guardWrite, LoadingBlock, showToast, successHaptic, tapHaptic, useBarClearance, WorkoutMuscleMap } from "@/ui";
import { useWorkoutScreen } from "./queries";
import { NUM_PAD_HEIGHT, useNumPad } from "./NumPad";
import { PlanBanner } from "./PlanBanner";
import { WorkoutEditModal } from "./WorkoutEditModal";
import { UndoToast } from "./UndoToast";
import { prepareCompletion, useUndoableSetDelete, withoutPendingSet } from "./useUndoableSetDelete";
import { WorkoutActionBar } from "./WorkoutActionBar";
import { WorkoutExerciseList } from "./WorkoutExerciseList";
import { WorkoutSummaryCard } from "./WorkoutSummaryCard";
import { WorkoutTimerCard } from "./WorkoutTimerCard";
import { WorkoutTopBar } from "./WorkoutTopBar";
import { WorkoutNotesModal } from "./WorkoutNotesModal";
import { PlanChecklistModal } from "./PlanChecklistModal";
import { WorkoutSummaryModal } from "./WorkoutSummaryModal";
import { EmptyExercisesModal } from "./EmptyExercisesModal";

/** Workout screen (PWA WorkoutDetailScreen). DRAFT: timer, add exercise, sets, finish. COMPLETED: read-only. */
export function WorkoutScreen({ id }: { id: string }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const clearance = useBarClearance();
  const router = useRouter();
  const act = useAction();
  const { db } = useDb();
  const { workout, plan, previous, history, stats } = useWorkoutScreen(id);
  // Deleting a set or an exercise (button or swipe) is deferred for the undo window; the row is hidden meanwhile.
  const {
    pending: pendingDelete,
    request: requestDelete,
    undo: undoDeleteSet,
    flush: flushPendingSetDelete,
  } = useUndoableSetDelete((p) =>
    guardWrite(() => act((ctx) => (p.item ? deleteItem(ctx, p.id) : deleteSet(ctx, p.id)))),
  );
  const [expanded, setExpanded] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [summary, setSummary] = useState<WorkoutSummary | null>(null);
  const [emptyExercises, setEmptyExercises] = useState<{ id: string; name: string }[] | null>(null);
  const known = useRef<Set<string> | null>(null);
  const leaving = useRef(false);
  const scroll = useRef<KeyboardAwareScrollViewRef>(null);
  const scrollY = useRef(0);
  const { target: pad } = useNumPad();
  const { height: windowHeight } = useWindowDimensions();
  const padTop = windowHeight - NUM_PAD_HEIGHT - insets.bottom;

  // The edited set scrolls above the number pad (#262); the page gets room for it in paddingBottom.
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      pad?.editor.current?.measureInWindow((_x, y, _w, h) => {
        const covered = y + h + 12 - padTop;
        if (covered > 0) scroll.current?.scrollTo({ y: scrollY.current + covered, animated: true });
      }),
    );
    return () => cancelAnimationFrame(frame);
  }, [pad, padTop]);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/trainings"));

  // The workout vanished (deleted elsewhere): back to the list.
  useEffect(() => {
    if (!workout && !leaving.current) router.replace("/trainings");
  }, [workout, router]);

  // A newly added exercise opens by itself (and with it its pre-filled draft set).
  useEffect(() => {
    if (!workout) return;
    const ids = new Set(workout.items.map((i) => i.id));
    if (known.current) {
      const added = workout.items.find((i) => !known.current?.has(i.id));
      if (added) {
        setExpanded(added.id);
        setFresh(added.id);
      }
    }
    known.current = ids;
  }, [workout]);

  if (!workout) return <LoadingBlock />;
  const isCompleted = workout.status === "COMPLETED";
  const items = withoutPendingSet([...workout.items].sort((a, b) => a.orderInWorkout - b.orderInWorkout), pendingDelete);
  const canEdit = !isCompleted || editMode;

  const added = items.map((i) => i.exerciseId);
  const skipped = workout.skippedPlanExerciseIds ?? [];
  const next = nextFromPlan(plan, added, skipped);
  const nextName = next
    ? (plan?.items.find((i) => i.exerciseId === next.exerciseId)?.exercise.name ?? "")
    : null;
  const planTotal = plan?.items.length ?? 0;
  const planDone = planTotal - remainingFromPlan(plan, added, skipped);

  const remove = () => {
    setConfirmDelete(false);
    undoDeleteSet(); // a delete still waiting for "Cofnij" goes with the workout
    try {
      leaving.current = true;
      act((ctx) => deleteWorkout(ctx, id));
      goBack();
    } catch {
      leaving.current = false;
      showToast("Nie udało się usunąć treningu");
    }
  };

  const complete = (summaryItems: typeof items) => {
    try {
      const elapsed = computeWorkoutElapsed(workout, Date.now() + getClockOffset(db)).elapsed;
      const finished = computeWorkoutSummary(summaryItems, elapsed);
      finished.comparisons = summaryRecords(finished.exercises, listWorkouts(db, { status: "COMPLETED" }), id);
      act((ctx) => completeWorkout(ctx, id, elapsed));
      successHaptic();
      // The summary (from the local data) shows first; "Gotowe" goes back where finishing used to go.
      leaving.current = true;
      setSummary(finished);
    } catch {
      showToast("Nie udało się zapisać treningu");
    }
  };

  const addExercise = () => router.push({ pathname: "/exercise-picker", params: { workoutId: id } });

  const finish = () => {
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

  return (
    // A tap that nothing else takes leaves the set field, which closes the number pad.
    <View style={styles.root} onStartShouldSetResponder={() => true} onResponderRelease={() => Keyboard.dismiss()}>
    <KeyboardAwareScrollView
      ref={scroll}
      // The number pad is not a keyboard; the effect above does the scrolling for it.
      enabled={!pad}
      onScroll={(e) => {
        scrollY.current = e.nativeEvent.contentOffset.y;
      }}
      scrollEventThrottle={16}
      bottomOffset={24}
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 16, paddingBottom: clearance + (pad ? NUM_PAD_HEIGHT : 0) },
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <WorkoutTopBar
        workoutName={workout.workoutName}
        workoutDate={workout.workoutDate}
        isCompleted={isCompleted}
        editMode={editMode}
        onBack={goBack}
        onOpenDetails={() => setDetailsOpen(true)}
        onToggleEditMode={() => setEditMode((v) => !v)}
        onDelete={() => setConfirmDelete(true)}
      />

      {isCompleted ? (
        <WorkoutSummaryCard workout={workout} onOpenNotes={() => setNotesOpen(true)} />
      ) : (
        <>
          <WorkoutTimerCard
            workout={workout}
            planProgress={plan ? { done: planDone, total: planTotal } : null}
            onOpenNotes={() => setNotesOpen(true)}
            onOpenPlanChecklist={() => setPlanOpen(true)}
          />

          {plan ? (
            <PlanBanner
              nextName={nextName}
              onAdd={() => next && guardWrite(() => act((ctx) => addItem(ctx, id, next.exerciseId)))}
              onSkip={() => {
                try {
                  if (next) act((ctx) => skipPlanExercise(ctx, id, next.exerciseId));
                } catch {
                  // silent, as in the PWA
                }
              }}
            />
          ) : null}
        </>
      )}

      {/* Not while training: the owner wants the screen free of it (D-58). */}
      {isCompleted ? <WorkoutMuscleMap items={items} gender={loadBodyGender()} /> : null}

      <WorkoutExerciseList
        items={items}
        isCompleted={isCompleted}
        canEdit={canEdit}
        expanded={expanded}
        fresh={fresh}
        stats={stats}
        latestSetsByExerciseId={previous.latestSetsByExerciseId}
        previousSetsByExerciseId={previous.previousSetsByExerciseId}
        historyByExerciseId={history}
        swapPlan={isCompleted ? null : plan}
        onSwap={(itemId, exerciseId) => guardWrite(() => act((ctx) => swapItem(ctx, itemId, exerciseId)))}
        onToggle={(itemId) => {
          setFresh(null);
          setExpanded((cur) => (cur === itemId ? null : itemId));
        }}
        onAddSet={(itemId, data) =>
          guardWrite(() => {
            act((ctx) => addSet(ctx, itemId, data));
            tapHaptic();
          })
        }
        onUpdateSet={(setId, data) =>
          guardWrite(() => {
            act((ctx) => updateSet(ctx, setId, data));
            tapHaptic();
          })
        }
        onDeleteSet={(setId) => requestDelete({ id: setId })}
        onDeleteItem={(itemId) => requestDelete({ id: itemId, item: true })}
        onUpdateNotes={(itemId, notes) => guardWrite(() => act((ctx) => updateItemNotes(ctx, itemId, notes)))}
      />
      {isCompleted ? (
        <WorkoutActionBar isCompleted editMode={editMode} onAddExercise={addExercise} onFinish={finish} />
      ) : null}
      <PlanChecklistModal
        isOpen={planOpen}
        plan={plan}
        addedExerciseIds={added}
        skippedExerciseIds={skipped}
        onClose={() => setPlanOpen(false)}
        onAdd={(exerciseId) => guardWrite(() => act((ctx) => addItem(ctx, id, exerciseId)))}
      />
      <EmptyExercisesModal
        names={emptyExercises ? emptyExercises.map((e) => e.name) : null}
        onConfirm={removeEmptyAndFinish}
        onClose={() => setEmptyExercises(null)}
      />
      <ConfirmModal
        title="Usunąć trening?"
        message={confirmDelete ? "Zniknie razem z ćwiczeniami i seriami. Tej operacji nie można cofnąć." : null}
        confirmLabel="Usuń"
        onConfirm={remove}
        onClose={() => setConfirmDelete(false)}
      />
      <WorkoutSummaryModal summary={summary} onClose={goBack} />
      <WorkoutNotesModal
        isOpen={notesOpen}
        initialNotes={workout.workoutNotes}
        onClose={() => setNotesOpen(false)}
        onSave={(notes) => act((ctx) => updateWorkout(ctx, id, { workoutNotes: notes }))}
      />
      <WorkoutEditModal
        isOpen={detailsOpen}
        workout={workout}
        onClose={() => setDetailsOpen(false)}
        onSave={(patch) => act((ctx) => updateWorkout(ctx, id, patch))}
      />
    </KeyboardAwareScrollView>
    {!isCompleted ? <WorkoutActionBar isCompleted={false} editMode={editMode} onAddExercise={addExercise} onFinish={finish} /> : null}
    {pendingDelete ? <UndoToast message={pendingDelete.item ? "Usunięto ćwiczenie" : "Usunięto serię"} onUndo={undoDeleteSet} bottom={clearance + 8} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 16 },
});
