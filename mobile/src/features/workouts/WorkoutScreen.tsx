import { workSets } from "@/domain/timedSets";
import { useIsFocused, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Keyboard, StyleSheet, useWindowDimensions, View } from "react-native";
import { KeyboardAwareScrollView, type KeyboardAwareScrollViewRef } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  addExerciseWithPair,
  addExercisesWithPairs,
  getWorkout,
  addItemPairedWith,
  addSet,
  linkItems,
  setExerciseTimed,
  unlinkItemSuperset,
  deleteItem,
  deleteSet,
  deleteWorkout,
  skipPlanExercise,
  swapItem,
  itemExists,
  updateItemNotes,
  updateSet,
  updateWorkout,
} from "@/db/repositories";
import type { Ctx } from "@/db/types";
import { supersetCandidates, startsRestAfterSet } from "@/domain/superset";
import { nextFromPlan, planSlotOf, remainingFromPlan, remainingPlanExerciseIds } from "@/domain/planNext";
import { bannerAfter, currentItem, doneCount, finishQuestion, nextOpenItem, screenOf } from "@/domain/nextExercise";
import { exerciseTargetSets } from "@/domain/progression";
import { loadProgressionSettings } from "@/features/settings/progressionStore";
import { useAction, useDb } from "@/providers";
import { useTheme } from "@/theme";
import { ConfirmModal, guardWrite, LoadingBlock, showToast, tapHaptic, useBarClearance, useScreenAwake } from "@/ui";
import { useWorkoutScreen } from "./queries";
import { useShownPanel } from "./NumPad";
import { WorkoutEditModal } from "./WorkoutEditModal";
import { UndoToast } from "./UndoToast";
import { useUndoableSetDelete, withoutPendingSet } from "./useUndoableSetDelete";
import { useWorkoutCompletion } from "./useWorkoutCompletion";
import { ActiveWorkoutBar } from "./ActiveWorkoutBar";
import { WorkoutActionBar } from "./WorkoutActionBar";
import { dismissRestOffer, startRest } from "./restTimerStore";
import { countedExerciseId } from "./setCountStore";
import { revealDelta } from "./revealDelta";
import { SupersetDialog } from "./SupersetDialog";
import { FirstExercise } from "./FirstExercise";
import { WorkoutExerciseList } from "./WorkoutExerciseList";
import { WorkoutExerciseSteps, WorkoutExerciseTabs } from "./WorkoutExerciseTabs";
import type { ViewHandle } from "./WorkoutItemCard";
import { ExercisePage } from "./ExercisePage";
import { PlanBanner } from "./PlanBanner";
import { WorkoutOverview } from "./WorkoutOverview";
import { WorkoutTopBar } from "./WorkoutTopBar";
import { WorkoutNotesModal } from "./WorkoutNotesModal";
import { PlanChecklistModal } from "./PlanChecklistModal";
import { ShareButton } from "./SharePanel";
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
  const { workout, records, recordOf, plan, previous, history, coachTips, stats, times, machineViews, gymId, bodyKg } = useWorkoutScreen(id);
  useScreenAwake(useIsFocused() && !!workout && workout.status !== "COMPLETED");
  // An exercise of the plan without a set is skipped, not only deleted (#653).
  const skipWith = (item?: { exerciseId: string; sets: readonly unknown[] }) => (item && workout?.status !== "COMPLETED" && item.sets.length === 0 ? planSlotOf(plan, item.exerciseId) : null);
  // Deleting a set or an exercise (button or swipe) is deferred for the undo window; the row is hidden meanwhile.
  const {
    pending: pendingDelete,
    request: requestDelete,
    undo: undoDeleteSet,
    flush: flushPendingSetDelete,
  } = useUndoableSetDelete((p) =>
    guardWrite(() =>
      act((ctx) => {
        if (!p.item) return deleteSet(ctx, p.id);
        const slot = skipWith(workout?.items.find((i) => i.id === p.id));
        deleteItem(ctx, p.id);
        // Without the skip "Kolejne z planu" would offer the same exercise again.
        if (slot) skipPlanExercise(ctx, id, slot);
      }),
    ),
  );
  const [expanded, setExpanded] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // The item whose "⇄ Połącz w superserię" dialog is open (#341).
  const [pairingId, setPairingId] = useState<string | null>(null);
  // "+ Dodaj nowe ćwiczenie": the picker opens once the dialog is gone (iOS cannot present during the fade-out).
  const pendingPicker = useRef<string | null>(null);
  const openPairPicker = () => {
    const itemId = pendingPicker.current;
    pendingPicker.current = null;
    if (itemId) router.push({ pathname: "/exercise-picker", params: { workoutId: id, pairWith: itemId } });
  };
  const [known, setKnown] = useState<string[] | null>(null);
  const leaving = useRef(false);
  const scroll = useRef<KeyboardAwareScrollViewRef>(null);
  const scrollY = useRef(0);
  const { editor: editedRow, height: panelHeight } = useShownPanel();
  const { height: windowHeight } = useWindowDimensions();
  const panelTop = windowHeight - panelHeight;
  const items = workout ? withoutPendingSet([...workout.items].sort((a, b) => a.orderInWorkout - b.orderInWorkout), pendingDelete) : [];
  const { summary, question, closeQuestion, reopen, emptyExercises, closeEmptyExercises, finish, removeEmptyAndFinish } = useWorkoutCompletion({
    id,
    workout,
    items,
    plan,
    pendingDelete,
    flushPendingSetDelete,
    leavingRef: leaving,
  });

  // The edited row scrolls above the set panel (#262), again when the panel grows by its error line (#479); the page gets
  // room for it in paddingBottom.
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      editedRow?.current?.measureInWindow((_x, y, _w, h) => {
        const covered = y + h + 12 - panelTop;
        if (covered > 0) scroll.current?.scrollTo({ y: scrollY.current + covered, animated: true });
      }),
    );
    return () => cancelAnimationFrame(frame);
  }, [editedRow, panelTop]);

  // A set added by a tap scrolls above the bottom bar (or the set panel) when it would land under it (#345).
  const revealRow = (row: ViewHandle) => {
    requestAnimationFrame(() =>
      row.measureInWindow((_x, y, _w, h) => {
        const covered = revealDelta(y, h, editedRow ? panelTop : windowHeight - clearance);
        if (covered > 0) scroll.current?.scrollTo({ y: scrollY.current + covered, animated: true });
      }),
    );
  };

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/home"));

  // The workout vanished (deleted elsewhere): back to the list.
  useEffect(() => {
    if (!workout && !leaving.current) router.replace("/home");
  }, [workout, router]);

  const inProgress = !!workout && workout.status !== "COMPLETED";
  const progression = loadProgressionSettings();
  const planned = items.map((i) => ({ key: i.id, sets: workSets(i.sets).length, target: exerciseTargetSets(i.exercise.id, progression).sets, supersetGroup: i.supersetGroup }));
  // The next exercise opens by itself (ADR 076): on entering the workout, after the planned sets, and one just added.
  const [revealId, setRevealId] = useState<string | null>(null);
  // One exercise at a time (ADR 109).
  const openId = inProgress ? currentItem(planned, expanded) : expanded;
  const shownScreen = inProgress ? screenOf(planned, openId) : null;
  const lastScreen = useRef(shownScreen);
  useEffect(() => {
    if (lastScreen.current && shownScreen && lastScreen.current !== shownScreen) scroll.current?.scrollTo({ y: 0, animated: false });
    lastScreen.current = shownScreen;
  }, [shownScreen]);
  const openItem = (itemId: string) => {
    // Another screen starts at its top (above); within a pair the card is scrolled to.
    setRevealId(inProgress && screenOf(planned, itemId) !== shownScreen ? null : itemId);
    setExpanded(itemId);
  };
  const onExpanded = (itemId: string, card: ViewHandle) => {
    if (revealId !== itemId) return;
    setRevealId(null);
    requestAnimationFrame(() =>
      card.measureInWindow((_x, y, _w, h) => {
        const top = insets.top + 8;
        // As much of the card as fits, its header always in view.
        const delta = y < top ? y - top : Math.min(revealDelta(y, h, windowHeight - clearance), y - top);
        if (delta !== 0) scroll.current?.scrollTo({ y: Math.max(0, scrollY.current + delta), animated: true });
      }),
    );
  };
  // Adjusted while rendering, not in an effect: the list never shows once with nothing open.
  const itemIds = workout?.items.map((i) => i.id) ?? []; // with one waiting for "Cofnij", so undoing is not an addition
  if (workout && itemIds.join() !== known?.join()) {
    setKnown(itemIds);
    const first = inProgress ? nextOpenItem(planned, null) : null;
    if (known) {
      const added = itemIds.find((i) => !known.includes(i));
      if (added) openItem((known.length === 0 && first) || added);
    } else {
      // The exercise whose set is being counted comes first (#591).
      const counted = inProgress && items.find((i) => i.exerciseId === countedExerciseId(id));
      if (counted || first) setExpanded(counted ? counted.id : first);
    }
  }
  useEffect(() => dismissRestOffer, []);

  if (!workout) return <LoadingBlock />;
  const isCompleted = workout.status === "COMPLETED";
  const canEdit = !isCompleted || editMode;

  const added = items.map((i) => i.exerciseId);
  const skipped = workout.skippedPlanExerciseIds ?? [];
  const next = nextFromPlan(plan, added, skipped);
  const nextName = next
    ? (plan?.items.find((i) => i.exerciseId === next.exerciseId)?.exercise.name ?? "")
    : null;
  const planRemainingCount = remainingFromPlan(plan, added, skipped);
  // Plan exercises not added yet count too, so going one by one shows the whole plan (ADR 083).
  const progress = {
    done: doneCount(planned),
    total: planned.length + planRemainingCount,
  };
  // "Dodaj wszystkie": the same local write as adding one (addItem), in plan order, skipped ones left out; one sync request.
  // An exercise the plan pairs brings its partner along (#341): every add path goes through addExerciseWithPair.
  // A second quick tap comes before the screen is drawn again: what is in the workout is read anew (ADR 083).
  const inWorkout = (ctx: Ctx) => getWorkout(ctx.db, id)?.items.map((i) => i.exerciseId) ?? [];
  const addNextFromPlan = () =>
    next && guardWrite(() => act((ctx) => (inWorkout(ctx).includes(next.exerciseId) ? undefined : addExerciseWithPair(ctx, id, next.exerciseId))));
  // "Kolejne z planu": under the exercise on the screen, on top once all of them are done (ADR 090, 109). An empty workout has its own
  // two buttons for the plan (ADR 083).
  const bannerId = isCompleted ? null : bannerAfter(planned, openId);
  const planBanner = (quiet: boolean) =>
    nextName !== null && items.length > 0 ? (
      <PlanBanner
        nextName={nextName}
        quiet={quiet}
        onAdd={addNextFromPlan}
        onSkip={() => {
          try {
            if (next) act((ctx) => skipPlanExercise(ctx, id, next.exerciseId));
          } catch {
            // silent, as in the PWA
          }
        }}
      />
    ) : null;
  const addAllFromPlan = () =>
    guardWrite(() =>
      act((ctx) => addExercisesWithPairs(ctx, id, remainingPlanExerciseIds(plan, inWorkout(ctx), skipped))),
    );

  // Pair dialog (#341): workout exercises that can be paired, and plan exercises not added yet. A pair made here is kept
  // on the workout items only, never written to the plan.
  const pairingIndex = pairingId ? items.findIndex((i) => i.id === pairingId) : -1;
  const pairingItem = pairingIndex >= 0 ? items[pairingIndex] : undefined;
  const pairingCandidates = supersetCandidates(items, pairingIndex).map((i) => ({ id: items[i]!.id, name: items[i]!.exercise.name }));
  const planRemainingForPair = plan?.items
    .filter((p) => !added.includes(p.exerciseId) && !(p.alternativeExerciseIds ?? []).some((a) => added.includes(a)))
    .map((p) => ({ id: p.exerciseId, name: p.exercise.name }));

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

  const addExercise = () => router.push({ pathname: "/exercise-picker", params: { workoutId: id } });

  return (
    // A tap that nothing else takes closes the system keyboard.
    <View style={styles.root} onStartShouldSetResponder={() => true} onResponderRelease={() => Keyboard.dismiss()}>
    <KeyboardAwareScrollView
      ref={scroll}
      // The set panel is not a keyboard; the effect above does the scrolling for it.
      enabled={!editedRow}
      onScroll={(e) => {
        scrollY.current = e.nativeEvent.contentOffset.y;
      }}
      scrollEventThrottle={16}
      bottomOffset={24}
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 16, paddingBottom: Math.max(clearance, panelHeight + 24) },
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {isCompleted ? (
        <WorkoutTopBar
          workoutName={workout.workoutName}
          workoutDate={workout.workoutDate}
          editMode={editMode}
          onBack={goBack}
          onToggleEditMode={() => setEditMode((v) => !v)}
          onDelete={() => setConfirmDelete(true)}
        />
      ) : (
        <ActiveWorkoutBar
          workout={workout}
          progress={progress}
          onBack={goBack}
          onOpenNotes={() => setNotesOpen(true)}
          onOpenDetails={() => setDetailsOpen(true)}
          onOpenPlanChecklist={plan ? () => setPlanOpen(true) : undefined}
          onDelete={() => setConfirmDelete(true)}
        />
      )}

      {inProgress && items.length > 0 ? <WorkoutExerciseTabs items={items} planned={planned} current={openId} onSelect={openItem} /> : null}

      <WorkoutOverview
        workout={workout}
        records={records}
        editMode={editMode}
        onStartEdit={() => setEditMode(true)}
        items={items}
        planBanner={bannerId === null ? planBanner(false) : null}
        onOpenNotes={() => setNotesOpen(true)}
        onOpenDetails={() => setDetailsOpen(true)}
      />

      <ExercisePage screen={shownScreen}>
        <WorkoutExerciseList
          items={items}
          isCompleted={isCompleted}
          canEdit={canEdit}
          expanded={openId}
          paged={inProgress}
          stats={stats}
          firstExercise={isCompleted ? undefined : <FirstExercise stats={stats} lastSets={previous.latestSetsByExerciseId} onAdd={(exerciseId) => guardWrite(() => act((ctx) => (inWorkout(ctx).includes(exerciseId) ? undefined : addExerciseWithPair(ctx, id, exerciseId))))} onOpenAll={addExercise} />}
          latestSetsByExerciseId={previous.latestSetsByExerciseId}
          previousSetsByExerciseId={previous.previousSetsByExerciseId}
          previousTimesByExerciseId={previous.previousTimesByExerciseId}
          timesByExerciseId={times}
          onSetTimed={(exerciseId, timed) => guardWrite(() => act((ctx) => setExerciseTimed(ctx, exerciseId, timed)))}
          historyByExerciseId={history}
          coachTips={coachTips}
          recordOf={recordOf}
          bodyKg={bodyKg}
          gymId={gymId}
          machineByItemId={machineViews}
          swapPlan={isCompleted ? null : plan}
          onSwap={(itemId, exerciseId) => guardWrite(() => act((ctx) => swapItem(ctx, itemId, exerciseId)))}
          onToggle={(itemId) => {
            setExpanded((cur) => (cur === itemId && !inProgress ? null : itemId));
          }}
          onRevealRow={revealRow}
          onExpanded={onExpanded}
          onPlannedSetsDone={
            isCompleted
              ? undefined
              : (itemId) => {
                  const nextItem = nextOpenItem(planned, itemId);
                  if (nextItem) openItem(nextItem);
                  // The next plan exercise is on top now (ADR 090).
                  else if (next) scroll.current?.scrollTo({ y: 0, animated: true });
                }
          }
          onLinkSuperset={setPairingId}
          plan={plan}
          onUnlink={(itemId) => guardWrite(() => act((ctx) => unlinkItemSuperset(ctx, itemId)))}
          onAddSet={(itemId, data) =>
            guardWrite(() => {
              act((ctx) => addSet(ctx, itemId, data));
              tapHaptic();
              // A saved set starts the rest countdown (#339), except after the first exercise of a superset pair (#341).
              if (startsRestAfterSet(items, items.findIndex((i) => i.id === itemId))) startRest(id);
            })
          }
          onUpdateSet={(setId, data) =>
            guardWrite(() => {
              act((ctx) => updateSet(ctx, setId, data));
              tapHaptic();
            })
          }
          onDeleteSet={(setId) => {
            dismissRestOffer(); // its card would cover "Cofnij"
            requestDelete({ id: setId });
          }}
          onDeleteItem={(itemId) => requestDelete({ id: itemId, item: true })}
          skips={(item) => skipWith(item) !== null}
          onUpdateNotes={(itemId, notes) => guardWrite(() => act((ctx) => void (itemExists(ctx.db, itemId) && updateItemNotes(ctx, itemId, notes))))}
          planRemaining={plan && !isCompleted ? { count: planRemainingCount, nextName: nextName ?? undefined } : undefined}
          onAddNext={addNextFromPlan}
          onAddAll={addAllFromPlan}
          planBanner={bannerId !== null && nextName !== null ? { after: bannerId, node: planBanner(true) } : undefined}
        />
      </ExercisePage>
      {inProgress ? <WorkoutExerciseSteps items={items} planned={planned} current={openId} onSelect={openItem} /> : null}
      {isCompleted ? (
        <WorkoutActionBar isCompleted editMode={editMode} onAddExercise={addExercise} onFinish={() => finish()} />
      ) : null}
      {isCompleted && !editMode && items.some((i) => i.sets.length > 0) ? <ShareButton workout={workout} /> : null}
      <PlanChecklistModal
        isOpen={planOpen}
        plan={plan}
        addedExerciseIds={added}
        skippedExerciseIds={skipped}
        onClose={() => setPlanOpen(false)}
        onAdd={(exerciseId) => guardWrite(() => act((ctx) => addExerciseWithPair(ctx, id, exerciseId)))}
      />
      <SupersetDialog
        isOpen={pairingId !== null && pairingItem !== undefined}
        exerciseName={pairingItem?.exercise.name ?? ""}
        inWorkout={pairingCandidates}
        fromPlan={plan ? (planRemainingForPair ?? []) : null}
        planName={plan?.name}
        onClose={() => setPairingId(null)}
        onDismiss={openPairPicker}
        onPickWorkout={(otherId) => {
          if (pairingId) guardWrite(() => act((ctx) => linkItems(ctx, pairingId, otherId)));
          setPairingId(null);
        }}
        onPickPlan={(exerciseId) => {
          if (pairingId) guardWrite(() => act((ctx) => addItemPairedWith(ctx, pairingId, exerciseId)));
          setPairingId(null);
        }}
        onAddNew={() => {
          pendingPicker.current = pairingId;
          setPairingId(null);
          setTimeout(openPairPicker, 400);
        }}
      />
      <EmptyExercisesModal
        names={emptyExercises ? emptyExercises.map((e) => e.name) : null}
        onConfirm={removeEmptyAndFinish}
        onClose={closeEmptyExercises}
      />
      <ConfirmModal
        title="Usunąć trening?"
        message={confirmDelete ? "Zniknie razem z ćwiczeniami i seriami. Tego nie da się cofnąć." : null}
        confirmLabel="Usuń"
        onConfirm={remove}
        onClose={() => setConfirmDelete(false)}
      />
      <ConfirmModal
        title="Zakończyć trening?"
        message={question}
        confirmLabel="Zakończ trening"
        confirmVariant="primary"
        cancelLabel="Wróć do treningu"
        onConfirm={() => finish()}
        onClose={closeQuestion}
      />
      <WorkoutSummaryModal summary={summary} workoutId={id} workout={{ name: workout.workoutName || "Trening", date: workout.workoutDate }} onReopen={reopen} onClose={goBack} />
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
    {!isCompleted ? <WorkoutActionBar isCompleted={false} workoutId={id} allDone={progress.total > 0 && progress.done === progress.total} editMode={editMode} onAddExercise={addExercise} onFinish={() => finish(plan ? finishQuestion(planned, planRemainingCount) : null)} /> : null}
    {pendingDelete ? <UndoToast message={!pendingDelete.item ? "Usunięto serię" : skipWith(workout.items.find((i) => i.id === pendingDelete.id)) ? "Pominięto ćwiczenie" : "Usunięto ćwiczenie"} onUndo={undoDeleteSet} bottom={clearance + 8} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 16 },
});
