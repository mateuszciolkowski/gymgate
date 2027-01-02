import { workSets } from "@/utils/timedSets";
import { useRecordPlace } from "@/utils/recordPlaceStore";
import { recordSetIndex, workoutRecords } from "@/utils/workoutSummary";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useData, useWorkoutData, WorkoutNotFoundError } from "@/contexts/data";
import { ExerciseSelectionModal } from "@/features/exercises";
import { ActiveWorkoutBar } from "./ActiveWorkoutBar";
import { WorkoutTopBar } from "./WorkoutTopBar";
import { PlanBanner } from "./PlanBanner";
import { WorkoutOverview } from "./WorkoutOverview";
import { WorkoutActionBar } from "./WorkoutActionBar";
import { FirstExercise } from "./FirstExercise";
import { WorkoutExerciseList } from "./WorkoutExerciseList";
import { WorkoutExerciseSteps, WorkoutExerciseTabs } from "./WorkoutExerciseTabs";
import { WorkoutEditModal } from "./WorkoutEditModal";
import { WorkoutNotesModal } from "./WorkoutNotesModal";
import { PlanChecklistModal } from "./PlanChecklistModal";
import { ShareButton } from "@/features/share/ShareButton";
import { WorkoutSummaryModal } from "./WorkoutSummaryModal";
import { useWorkoutTimer } from "./useWorkoutTimer";
import { useWorkoutPlan } from "./useWorkoutPlan";
import { planSlotOf, remainingPlanExerciseIds } from "@/utils/planChecklist";
import { useWorkoutSetHandlers } from "./useWorkoutSetHandlers";
import { useWorkoutCompletion } from "./useWorkoutCompletion";
import { useWorkoutHistory } from "./useWorkoutHistory";
import { ConfirmModal } from "@/components/ui";
import { useScreenAwake } from "@/hooks/useScreenAwake";
import { showToast } from "@/utils/toast";
import { UndoToast } from "./UndoToast";
import { EmptyExercisesModal } from "./EmptyExercisesModal";
import { useBodyWeight } from "@/features/bodyWeight/useBodyWeight";
import { weightOn } from "@/utils/bodyWeight";
import { entriesForAll, exercisesToAdd, supersetCandidates, unlinkSuperset } from "@/utils/superset";
import { clientKey, type WorkoutItem } from "@/types";
import { bannerAfter, currentItem, doneCount, finishQuestion, nextOpenItem, screenOf } from "@/utils/nextExercise";
import { exerciseTargetSets } from "@/utils/progression";
import { loadProgressionSettings } from "@/utils/progressionStore";
import { dismissRestOffer } from "./restTimerStore";
import { countedExerciseId } from "./setCountStore";
import { withoutPendingSet } from "./useUndoableSetDelete";
import { SupersetDialog } from "./SupersetDialog";

interface WorkoutDetailScreenProps {
  workoutId: string;
  onBack: () => void;
  /** Beside the history on a computer (ADR 095): no "Wróć". */
  embedded?: boolean;
  onCreateNewExercise?: () => void;
  pendingExerciseId?: string | null;
  onExerciseAdded?: () => void;
}

export function WorkoutDetailScreen({
  workoutId,
  onBack,
  embedded = false,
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
  const { saveExerciseTimed } = useAuth();
  const timedExerciseIds = useMemo(() => new Set(exercises.filter((e) => e.timed).map((e) => e.id)), [exercises]);
  const saveTimed = useRef(saveExerciseTimed);
  saveTimed.current = saveExerciseTimed;
  const handleSetTimed = useCallback((exerciseId: string, timed: boolean) => void saveTimed.current(exerciseId, timed).catch(() => showToast("Nie udało się zapisać zmian")), []);
  const bodyWeight = useBodyWeight();
  const bodyKgToday = weightOn(bodyWeight.log, bodyWeight.today)?.kg ?? null;

  const {
    workout,
    loading,
    error,
    addExercise,
    addExercises,
    addSet,
    updateSet,
    deleteSet,
    deleteExercise,
    updateExerciseNotes,
    setItemsSuperset,
    updateWorkout,
    completeWorkout,
    reopenWorkout,
  } = useWorkoutData(workoutId);

  // An exercise the user just added opens by itself (as in the app); one that comes with a sync does not.
  const openAdded = useRef(false);
  const workoutRef = useRef(workout);
  workoutRef.current = workout;

  // Seconds elapsed since the workout was created
  const elapsed = useWorkoutTimer(workout);
  useScreenAwake(!!workout && workout.status !== "COMPLETED");
  const { activePlan, nextFromPlan, planProgress, swapOptionsByExerciseId } = useWorkoutPlan(workout, plans, exercises);
  const remainingFromPlanCount = planProgress ? planProgress.total - planProgress.done : 0;
  const entriesFor = useCallback(
    (exerciseId: string, inWorkout: string[]) => exercisesToAdd(activePlan?.items, exerciseId, inWorkout),
    [activePlan],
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

  // An exercise of the plan without a set is skipped, not only deleted (#653).
  const skipWith = useCallback(
    (item: WorkoutItem) => (workoutRef.current?.status !== "COMPLETED" && item.sets.length === 0 ? planSlotOf(activePlan, item.exerciseId) : null),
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
  } = useWorkoutSetHandlers({ workoutRef, workoutId, onBack, addSet, updateSet, deleteSet, deleteExercise, skipWith, skipPlanExercise: handleSkipPlanExercise, addExercise, entriesFor });
  const place = useRecordPlace(workouts);
  const { summary, question, closeQuestion, reopening, handleReopen, emptyExercises, finishing, closeEmptyExercises, handleCompleteWorkout, handleRemoveEmptyAndComplete } =
    useWorkoutCompletion({
      place,
      workout,
      elapsed,
      workouts,
      plan: activePlan,
      pendingSetDelete,
      flushPendingSetDelete,
      completeWorkout,
      reopenWorkout,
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
      openAdded.current = true;
      return addWithPartner(exerciseId, new Set(current.items.map((i) => i.exerciseId))).catch((error) => {
        if (error instanceof WorkoutNotFoundError) {
          onBack();
        }
      });
    },
    [addWithPartner, onBack],
  );

  // The two buttons of an empty workout (ADR 083): a second quick tap, on either, must not add an exercise twice.
  const startingPlan = useRef(false);
  const startPlanOnce = async (add: () => Promise<void> | void) => {
    if (startingPlan.current) return;
    startingPlan.current = true;
    try {
      await add();
    } finally {
      startingPlan.current = false;
    }
  };

  // "Dodaj wszystkie": the remaining plan exercises in plan order, each pair once (skipped ones stay out).
  const handleAddAllFromPlan = useCallback(async () => {
    const current = workoutRef.current;
    if (!current || !activePlan) return;
    const present = current.items.map((i) => i.exerciseId);
    try {
      openAdded.current = true;
      await addExercises(entriesForAll(activePlan.items, remainingPlanExerciseIds(activePlan, present, current.skippedPlanExerciseIds ?? []), present));
    } catch (error) {
      if (error instanceof WorkoutNotFoundError) onBack();
    }
  }, [activePlan, addExercises, onBack]);

  const handleAddExercise = useCallback(
    (exerciseId: string) => {
      if (!workoutRef.current) return;
      handleAddFromPlan(exerciseId);
      setIsExerciseModalOpen(false);
    },
    [handleAddFromPlan],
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

  const records = useMemo(() => (workout?.status === "COMPLETED" ? workoutRecords(workouts, place).get(workout.id) : undefined) ?? [], [workout?.status, workout?.id, workouts, place]);
  const drafted = workout && workout.status !== "COMPLETED" ? workout : null;
  const recordOf = useMemo(() => (drafted ? (item: typeof drafted.items[number]) => recordSetIndex(item, drafted, workouts, place) : undefined), [drafted, workouts, place]);
  const { latestSetsByExerciseId, previousSetsByExerciseId, previousTimesByExerciseId, timesByExerciseId, historyByExerciseId, coachTips, machineByItemId, gymId } = useWorkoutHistory(workouts, workoutId, workout);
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
    openAdded.current = true;
    setItemsSuperset([{ itemId: id, supersetGroup: group }])
      .then(() => addExercise({ exerciseId, supersetGroup: group }))
      .catch(failSuperset);
  };

  // The chosen alternative opens like any exercise just added; without this the swap left every card closed.
  const swapExercise = useCallback((itemId: string, exerciseId: string) => {
    openAdded.current = true;
    return handleSwapExercise(itemId, exerciseId);
  }, [handleSwapExercise]);

  // The next exercise opens by itself (ADR 076): on entering the workout, after the planned sets, and one just added.
  const inProgress = !!workout && workout.status !== "COMPLETED";
  const visibleItems = useMemo(() => withoutPendingSet(orderedWorkoutItems, pendingSetDelete), [orderedWorkoutItems, pendingSetDelete]);
  const plannedItems = useMemo(() => {
    const settings = loadProgressionSettings();
    return visibleItems.map((i) => ({
      key: clientKey(i),
      sets: workSets(i.sets).length,
      target: exerciseTargetSets(i.exerciseId, settings).sets,
      supersetGroup: i.supersetGroup,
    }));
  }, [visibleItems]);
  const plannedRef = useRef(plannedItems);
  plannedRef.current = plannedItems;
  const revealKey = useRef<string | null>(null);
  // One exercise at a time (ADR 109); beside the history on a computer they stay a list (ADR 095).
  const paged = inProgress && !embedded;
  const openKey = paged ? currentItem(plannedItems, expandedItemId) : expandedItemId;
  const shownScreen = paged ? screenOf(plannedItems, openKey) : null;
  const shownRef = useRef(shownScreen);
  const openItem = useCallback((key: string) => {
    // Another screen starts at its top (below); within a pair the card is scrolled to.
    revealKey.current = paged && screenOf(plannedRef.current, key) !== shownRef.current ? null : key;
    setExpandedItemId(key);
  }, [paged]);
  const knownKeys = useRef<Set<string> | null>(null);
  const keys = plannedItems.map((i) => i.key).join("|");
  useEffect(() => {
    if (!inProgress) return;
    const known = knownKeys.current;
    const fresh = plannedRef.current.filter((i) => !known?.has(i.key));
    knownKeys.current = new Set([...(known ?? []), ...fresh.map((i) => i.key)]);
    if (!known) {
      // The exercise whose set is being counted comes first (#591).
      const counted = countedExerciseId(workoutId);
      const item = counted && workoutRef.current?.items.find((i) => i.exerciseId === counted);
      setExpandedItemId(item ? clientKey(item) : nextOpenItem(plannedRef.current, null));
    } else if (openAdded.current && fresh.length > 0) {
      openAdded.current = false;
      const first = known.size === 0 ? nextOpenItem(plannedRef.current, null) : fresh[0]!.key;
      if (first) openItem(first);
    }
  }, [inProgress, keys, openItem, workoutId]);
  const hasNextFromPlan = nextFromPlan !== null;
  const topRef = useRef<HTMLDivElement>(null);
  const handlePlannedSetsDone = useCallback(
    (key: string) => {
      const next = nextOpenItem(plannedRef.current, key);
      if (next) openItem(next);
      // The next plan exercise is on top now (ADR 090).
      else if (hasNextFromPlan) topRef.current?.scrollIntoView?.({ block: "start", behavior: "smooth" });
    },
    [openItem, hasNextFromPlan],
  );
  useEffect(() => {
    const key = revealKey.current;
    revealKey.current = null;
    if (embedded || !key || key !== expandedItemId) return;
    Array.from(document.querySelectorAll<HTMLElement>("[data-item-key]"))
      .find((el) => el.dataset.itemKey === key)
      ?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [expandedItemId, embedded]);
  useEffect(() => {
    const before = shownRef.current;
    shownRef.current = shownScreen;
    if (before && shownScreen && before !== shownScreen) topRef.current?.scrollIntoView?.({ block: "start" });
  }, [shownScreen]);
  useEffect(() => dismissRestOffer, []);

  const handleToggleExpand = useCallback((itemId: string) => {
    setExpandedItemId((prev) => (prev === itemId && !paged ? null : itemId));
  }, [paged]);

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
  const pendingItem = pendingSetDelete && workout.items.find((i) => i.id === pendingSetDelete.itemId || i.clientId === pendingSetDelete.itemId);
  // Plan exercises not added yet count too, so going one by one shows the whole plan (ADR 083).
  const progress = {
    done: doneCount(plannedItems),
    total: plannedItems.length + remainingFromPlanCount,
  };

  // "Kolejne z planu": under the exercise on the screen, on top once all of them are done (ADR 090, 109). An empty workout has its own
  // two buttons for the plan (ADR 083).
  const bannerKey = isCompleted ? null : bannerAfter(plannedItems, openKey);
  const planBanner = (quiet: boolean) =>
    activePlan && nextFromPlan && workout.items.length > 0 ? <PlanBanner next={nextFromPlan} onAdd={handleAddFromPlan} onSkip={handleSkipPlanExercise} quiet={quiet} /> : null;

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
      <div ref={topRef} className={`px-4 sm:px-5 pt-4 screen-enter max-w-3xl ${embedded ? "wide:px-7 wide:pt-6" : "mx-auto"}`}>
        {isCompleted ? (
          <WorkoutTopBar
            workoutName={workout.workoutName}
            workoutDate={workout.workoutDate}
            isEditMode={isEditMode}
            onBack={embedded ? undefined : onBack}
            onToggleEditMode={() => setIsEditMode((v) => !v)}
            onDelete={() => setConfirmDelete(true)}
          />
        ) : (
          <ActiveWorkoutBar
            workout={workout}
            elapsed={elapsed}
            progress={progress}
            onBack={onBack}
            onOpenNotes={() => setIsWorkoutNotesModalOpen(true)}
            onOpenDetails={() => setIsWorkoutEditModalOpen(true)}
            onOpenPlanChecklist={activePlan ? () => setIsPlanChecklistOpen(true) : undefined}
            onDelete={() => setConfirmDelete(true)}
          />
        )}

        {paged && visibleItems.length > 0 && <WorkoutExerciseTabs items={visibleItems} planned={plannedItems} current={openKey} onSelect={openItem} />}

        <WorkoutOverview
          workout={workout}
          records={records}
          isEditMode={isEditMode}
          onStartEdit={() => setIsEditMode(true)}
          planBanner={bannerKey === null ? planBanner(false) : null}
          onOpenNotes={() => setIsWorkoutNotesModalOpen(true)}
          onOpenDetails={() => setIsWorkoutEditModalOpen(true)}
        />

        <WorkoutExerciseList
          recordOf={recordOf}
          items={orderedWorkoutItems}
          pendingSetDelete={pendingSetDelete}
          isCompleted={isCompleted}
          isEditMode={isEditMode}
          expandedItemId={openKey}
          paged={paged}
          allOpen={embedded}
          allStats={allStats}
          latestSetsByExerciseId={latestSetsByExerciseId}
          previousSetsByExerciseId={previousSetsByExerciseId}
          timedExerciseIds={timedExerciseIds}
          previousTimesByExerciseId={previousTimesByExerciseId}
          timesByExerciseId={timesByExerciseId}
          onSetTimed={handleSetTimed}
          historyByExerciseId={historyByExerciseId}
          coachTips={coachTips}
          machineByItemId={machineByItemId}
          gymId={gymId}
          swapOptionsByExerciseId={swapOptionsByExerciseId}
          onSwapExercise={swapExercise}
          bodyKgToday={bodyKgToday}
          onToggleExpand={handleToggleExpand}
          onUpdateSet={handleUpdateSet}
          onDeleteSet={handleDeleteSet}
          onAddSet={handleAddSet}
          onDeleteExercise={handleDeleteExercise}
          onUpdateExerciseNotes={updateExerciseNotes}
          onOpenSuperset={setSupersetForId}
          onUnlinkSuperset={handleUnlinkSuperset}
          onPlannedSetsDone={handlePlannedSetsDone}
          skips={(item) => skipWith(item) !== null}
          planItems={activePlan?.items}
          planRemaining={activePlan ? { count: remainingFromPlanCount, nextName: nextFromPlan?.exercise.name } : undefined}
          firstExercise={isCompleted ? undefined : <FirstExercise lastSets={latestSetsByExerciseId} onAdd={(id) => void startPlanOnce(() => handleAddFromPlan(id))} onOpenAll={() => setIsExerciseModalOpen(true)} />}
          onAddNextFromPlan={() => nextFromPlan && void startPlanOnce(() => handleAddFromPlan(nextFromPlan.exerciseId))}
          onAddAllFromPlan={() => void startPlanOnce(handleAddAllFromPlan)}
          planBanner={bannerKey !== null && nextFromPlan ? { after: bannerKey, node: planBanner(true) } : undefined}
        />
        {paged && <WorkoutExerciseSteps items={visibleItems} planned={plannedItems} current={openKey} onSelect={openItem} />}
        {isCompleted && (
          <WorkoutActionBar isCompleted isEditMode={isEditMode} onAddExercise={() => setIsExerciseModalOpen(true)} onComplete={() => void handleCompleteWorkout()} />
        )}
        {isCompleted && !isEditMode && workout.items.some((i) => i.sets.length > 0) && <ShareButton workout={workout} workouts={workouts} />}
      </div>

      {/* Outside the animated screen div (its transform would become the bar's containing block). */}
      {!isCompleted && (
        <WorkoutActionBar isCompleted={false} workoutId={workoutId} allDone={progress.total > 0 && progress.done === progress.total} isEditMode={isEditMode} onAddExercise={() => setIsExerciseModalOpen(true)} onComplete={() => void handleCompleteWorkout(activePlan ? finishQuestion(plannedItems, remainingFromPlanCount) : null)} />
      )}

      <ConfirmModal
        title="Usunąć trening?"
        message={confirmDelete ? "Zniknie razem z ćwiczeniami i seriami. Tego nie da się cofnąć." : null}
        confirmLabel="Usuń"
        onConfirm={() => void handleDeleteWorkout()}
        onClose={() => setConfirmDelete(false)}
      />
      {pendingSetDelete && <UndoToast message={pendingSetDelete.setId !== null ? "Usunięto serię" : pendingItem && skipWith(pendingItem) ? "Pominięto ćwiczenie" : "Usunięto ćwiczenie"} onUndo={undoDeleteSet} />}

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
      <ConfirmModal
        title="Zakończyć trening?"
        message={question}
        confirmLabel="Zakończ trening"
        confirmVariant="primary"
        cancelLabel="Wróć do treningu"
        onConfirm={() => void handleCompleteWorkout()}
        onClose={closeQuestion}
      />
      <WorkoutSummaryModal summary={summary} workoutId={workout.id} workout={{ name: workout.workoutName || "Trening", date: workout.workoutDate }} reopening={reopening} onReopen={() => void handleReopen()} onClose={onBack} />
    </>
  );
}
