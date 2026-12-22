import { useEffect, useRef, useState } from "react";
import type { Theme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/data";
import type { TabType, Screen, Workout, WorkoutPlan } from "@/types";
import type { Exercise } from "@/types";
import {
  computeWorkoutLastActivity,
  STALE_WORKOUT_MS,
} from "@/utils/workoutTimer";
import {
  MainLayout,
  BottomNavigation,
  NavigationDrawer,
} from "@/components";
import {
  HomeScreen,
  TrainingsScreen,
  TrainingsSwitch,
  WorkoutDetailScreen,
  WorkoutFormModal,
} from "@/features/workouts";
import {
  ExercisesScreen,
  AddExerciseScreen,
  EditExerciseScreen,
  exerciseDeleteImpact,
  useOfflinePhotos,
} from "@/features/exercises";
import { StatsScreen, StatsExerciseDetailScreen, GymWeightsScreen } from "@/features/stats";
import { PlansScreen, PlanEditScreen, PlanFormScreen, addPlanExercises, appendExercise, startWorkoutFromPlan, type PlanDraft } from "@/features/plans";
import { MenuScreen, AccountScreen, TrainingSettingsScreen } from "@/features/menu";
import { useFeedbackQueue } from "@/features/feedback";
import { CoachInviteLink, CoachPanel, forgetIsCoach, PlanChangedDialog } from "@/features/coach";
import { BodyWeightScreen } from "@/features/bodyWeight";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { showToast } from "@/utils/toast";
import { ToastHost } from "./ToastHost";
import { SyncFailureBanner } from "./SyncFailureBanner";
import { ConnectionStatusBanner } from "./ConnectionStatusBanner";
import { SyncStatusChip } from "./SyncStatusChip";
import { UpdateBanner } from "./UpdateBanner";
import { StaleWorkoutDialog } from "./StaleWorkoutDialog";

interface AuthenticatedAppProps {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  screen: Screen;
  setScreen: (screen: Screen) => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
}

/** Main (tab) screens show the ☰ button in the top strip (#141); sub-screens have their back button. */
const MAIN_SCREENS: readonly Screen[] = ["home", "trainings", "exercises", "stats", "plans", "menu", "clients"];

export function AuthenticatedApp({
  activeTab,
  setActiveTab,
  screen,
  setScreen,
  theme,
  setTheme,
}: AuthenticatedAppProps) {
  const { requestLeave, dialog: leaveDialog } = useLeaveGuard();
  // "Podopieczni" chosen while a trainee is open goes back to the list.
  const [clientsVisit, setClientsVisit] = useState(0);
  const changeTab = (tab: TabType) =>
    requestLeave(() => {
      if (tab === "clients") setClientsVisit((n) => n + 1);
      setActiveTab(tab);
    });
  useEffect(() => forgetIsCoach, []);
  const { user: authUser, refreshUser, setActivePlanKey } = useAuth();
  const {
    createWorkout,
    addExercisesToWorkout,
    createExercise,
    updateExercise,
    deleteExercise,
    resolveExerciseId,
    activeWorkoutId,
    getWorkout,
    completeWorkout,
    isLoading,
    failedSyncOperations,
    dismissSyncFailures,
    syncNow,
    refetchAll,
    isOnline,
    pendingSyncCount,
    plans,
    exercises,
    workouts,
    lastSync,
    duplicatePlan,
  } = useData();
  useFeedbackQueue(isOnline, lastSync);
  useOfflinePhotos({
    plans,
    exercises,
    activeWorkout: (activeWorkoutId && getWorkout(activeWorkoutId)) || null,
    isOnline,
  });

  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);
  const [editingPlan, setEditingPlan] = useState<WorkoutPlan | null>(null);
  // The plan with days open in "Edytuj plan" (ADR 068); the plan form returns there instead of to Plany.
  const [editingProgramId, setEditingProgramId] = useState<string | null>(null);
  // A new plan still without days (ADR 070): its name, until its first day is saved.
  const [draftProgramName, setDraftProgramName] = useState<string | null>(null);
  // The plan a new day is added to, for the plan form (ADR 070).
  const [newDayOf, setNewDayOf] = useState<{ programId: string; programName: string } | null>(null);
  const [selectedWorkoutId, setSelectedWorkoutId] = useState<string | null>(
    null,
  );
  // Screen that opened "add-exercise" — decides where to return and whether to add to the workout.
  const [addExerciseOrigin, setAddExerciseOrigin] = useState<
    "workout-detail" | "plan-form" | "exercises"
  >("exercises");
  // Unsaved plan form state, kept here so it survives the trip to "add-exercise".
  const [planDraft, setPlanDraft] = useState<PlanDraft | null>(null);
  const [pendingExerciseAdd, setPendingExerciseAdd] = useState<string | null>(
    null,
  );
  const [selectedStatsExerciseId, setSelectedStatsExerciseId] = useState<
    string | null
  >(null);
  // The exercise screen opens from Ćwiczenia and from Statystyki; back returns there.
  const [exerciseDetailOrigin, setExerciseDetailOrigin] = useState<"exercises" | "stats">("stats");
  const closePlanEdit = () => {
    setEditingProgramId(null);
    setDraftProgramName(null);
    setScreen("plans");
    setActiveTab("plans");
  };
  const openExercise = (exerciseId: string, origin: "exercises" | "stats") => {
    setSelectedStatsExerciseId(exerciseId);
    setExerciseDetailOrigin(origin);
    setScreen("stats-exercise-detail");
  };
  // Waga opens from Start, Ustawienia → Trening and an exercise's stats (ADR 039, 053); back returns there.
  type BodyWeightOrigin = "home" | "training-settings" | "stats-exercise-detail";
  const [bodyWeightOrigin, setBodyWeightOrigin] = useState<BodyWeightOrigin>("home");
  const openBodyWeight = (origin: BodyWeightOrigin) => {
    setBodyWeightOrigin(origin);
    setScreen("body-weight");
  };
  const [isWorkoutFormOpen, setIsWorkoutFormOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [staleWorkout, setStaleWorkout] = useState<Workout | null>(null);
  const staleCheckDone = useRef(new Set<string>());

  useEffect(() => {
    if (
      screen === "workout-detail" &&
      selectedWorkoutId &&
      !getWorkout(selectedWorkoutId)
    ) {
      setSelectedWorkoutId(null);
      setScreen("trainings");
    }
  }, [screen, selectedWorkoutId, getWorkout, setScreen, setSelectedWorkoutId]);

  useEffect(() => {
    if (isLoading || !activeWorkoutId) return;
    if (staleCheckDone.current.has(activeWorkoutId)) return;

    const workout = getWorkout(activeWorkoutId);
    if (!workout || workout.status === "COMPLETED") return;

    staleCheckDone.current.add(activeWorkoutId);

    const lastActivity = computeWorkoutLastActivity(workout);
    if (Date.now() - lastActivity > STALE_WORKOUT_MS) {
      setStaleWorkout(workout);
    }
  }, [activeWorkoutId, isLoading, getWorkout]);

  const activeWorkout = activeWorkoutId ? getWorkout(activeWorkoutId) : null;
  const workoutStartedAt =
    activeWorkout && activeWorkout.status !== "COMPLETED"
      ? activeWorkout.createdAt
      : null;

  const handleCompleteStaleWorkout = async () => {
    if (!staleWorkout) return;
    // Re-fetch the workout from current state — the snapshot in staleWorkout
    // may have been captured before server data arrived (items: []), which
    // would produce durationSeconds = 0.
    const currentWorkout = getWorkout(staleWorkout.id) ?? staleWorkout;
    const lastActivity = computeWorkoutLastActivity(currentWorkout);
    const durationSeconds = Math.max(
      0,
      Math.floor((lastActivity - new Date(currentWorkout.createdAt).getTime()) / 1000),
    );
    // Close on the tap: completeWorkout waits for the PATCH and a stats refresh, which on an iPhone just
    // resumed from the background can take seconds, and the dialog looked frozen meanwhile (#393).
    setStaleWorkout(null);
    try {
      await completeWorkout(staleWorkout.id, durationSeconds);
    } catch {
      // Bring the dialog back so the user can retry.
      setStaleWorkout(staleWorkout);
    }
  };

  const handleDismissStaleWorkout = () => setStaleWorkout(null);

  const handleAddWorkoutClick = () => {
    if (activeWorkout && activeWorkout.status !== "COMPLETED") {
      setSelectedWorkoutId(activeWorkoutId);
      setScreen("workout-detail");
    } else {
      setIsWorkoutFormOpen(true);
    }
  };

  const handleCreateWorkout = async (data: {
    workoutName?: string;
    gymName?: string;
    gymId?: string | null;
    workoutDate: string;
    workoutPlanId?: string;
  }) => {
    try {
      const newWorkout = await createWorkout(data);
      await addPlanExercises(newWorkout, plans.find((p) => p.id === data.workoutPlanId), addExercisesToWorkout);
      setIsWorkoutFormOpen(false);
      setSelectedWorkoutId(newWorkout.id);
      setScreen("workout-detail");
    } catch (error) {
      showToast("Nie udało się utworzyć treningu");
      // Re-throw so the modal unlocks its button and allows retrying.
      throw error;
    }
  };

  // One tap from a plan card. Same rule as the "new workout" button: a workout in progress
  // is opened instead of starting a second one. Default date = now, no gym.
  // A built-in plan (the starter card) is a template: the workout runs on the user's own copy (ADR 058).
  const handleStartFromPlan = async (plan: WorkoutPlan) => {
    try {
      const id = await startWorkoutFromPlan(plan, {
        activeWorkout: activeWorkout ?? null,
        createWorkout,
        addExercises: addExercisesToWorkout,
        copy: { plans, userId: authUser?.id ?? "", duplicatePlan, activePlanKey: authUser?.activePlanKey, setActivePlanKey },
      });
      setSelectedWorkoutId(id);
      setScreen("workout-detail");
    } catch {
      showToast("Nie udało się utworzyć treningu");
    }
  };

  const renderTrainingsScreen = () => (
    <TrainingsScreen
      onSelectWorkout={(workoutId) => {
        setSelectedWorkoutId(workoutId);
        setScreen("workout-detail");
      }}
    />
  );

  const renderScreen = () => {
    if (screen === "workout-detail") {
      // getWorkout resolves a temp id through the id mapping: once an
      // offline-created workout syncs, its id changes under the open screen.
      const selectedWorkout = selectedWorkoutId
        ? getWorkout(selectedWorkoutId)
        : undefined;
      if (!selectedWorkout) {
        return renderTrainingsScreen();
      }

      return (
        <WorkoutDetailScreen
          workoutId={selectedWorkout.id}
          // Back to the tab the workout was opened from (Start, Treningi, Plany).
          onBack={() => {
            setSelectedWorkoutId(null);
            setScreen(activeTab);
          }}
          onCreateNewExercise={() => {
            setAddExerciseOrigin("workout-detail");
            setScreen("add-exercise");
          }}
          pendingExerciseId={pendingExerciseAdd}
          onExerciseAdded={() => setPendingExerciseAdd(null)}
        />
      );
    }

    if (screen === "add-exercise") {
      return (
        <AddExerciseScreen
          isAdmin={authUser?.isAdmin}
          onBack={() => requestLeave(() => setScreen(addExerciseOrigin))}
          // A failure propagates so the form stays open with the server's text (DataContext rolls back).
          onAddExercise={async (data) => {
            const newExercise = await createExercise(data);
            if (addExerciseOrigin === "workout-detail") {
              setPendingExerciseAdd(newExercise.id);
            } else if (addExerciseOrigin === "plan-form") {
              setPlanDraft((d) => d && appendExercise(d, newExercise));
            }
            setScreen(addExerciseOrigin);
          }}
        />
      );
    }

    if (screen === "edit-exercise" && editingExercise) {
      return (
        <EditExerciseScreen
          exercise={editingExercise}
          onBack={() =>
            requestLeave(() => {
              setEditingExercise(null);
              setScreen("stats-exercise-detail");
            })
          }
          // A failure propagates so the form stays open with the server's text (DataContext rolls back).
          onUpdate={async (id, data) => {
            await updateExercise(id, data);
            setEditingExercise(null);
            setScreen("stats-exercise-detail");
          }}
          deleteImpact={exerciseDeleteImpact(resolveExerciseId(editingExercise.id), workouts, plans)}
          onDelete={async () => {
            try {
              await deleteExercise(editingExercise.id);
              setEditingExercise(null);
              setSelectedStatsExerciseId(null);
              // Back to the tab the exercise was opened from (Ćwiczenia or Statystyki), tab bar included.
              setActiveTab(exerciseDetailOrigin);
            } catch (error) {
              showToast(error instanceof Error ? error.message : "Błąd podczas usuwania ćwiczenia");
            }
          }}
        />
      );
    }

    if (screen === "stats-exercise-detail" && selectedStatsExerciseId) {
      return (
        <StatsExerciseDetailScreen
          key={selectedStatsExerciseId}
          // An exercise created offline keeps its temp id here; after sync the list and workouts use the server id.
          exerciseId={resolveExerciseId(selectedStatsExerciseId)}
          onBack={() => {
            setSelectedStatsExerciseId(null);
            setScreen(exerciseDetailOrigin);
          }}
          onEdit={(exercise) => {
            setEditingExercise(exercise);
            setScreen("edit-exercise");
          }}
          onOpenExercise={(id) => openExercise(id, exerciseDetailOrigin)}
          onOpenBodyWeight={() => openBodyWeight("stats-exercise-detail")}
        />
      );
    }

    if (screen === "gym-weights") {
      return <GymWeightsScreen onBack={() => setScreen("stats")} onOpenExercise={(id) => openExercise(id, "stats")} />;
    }

    if (screen === "account") {
      return <AccountScreen onBack={() => requestLeave(() => setScreen("menu"))} />;
    }

    if (screen === "training-settings") {
      return <TrainingSettingsScreen onBack={() => setScreen("menu")} onOpenBodyWeight={() => openBodyWeight("training-settings")} />;
    }

    if (screen === "body-weight") {
      return <BodyWeightScreen onBack={() => setScreen(bodyWeightOrigin)} />;
    }

    if (screen === "plan-edit" && editingProgramId) {
      return (
        <PlanEditScreen
          programId={editingProgramId}
          draftName={draftProgramName}
          onBack={() => requestLeave(closePlanEdit)}
          onCreatePlan={(day) => requestLeave(() => {
            // "+ Dodaj dzień" (ADR 070): a new day of that plan; a draft plan keeps its (renamed) name.
            if (draftProgramName !== null) setDraftProgramName(day.programName);
            setNewDayOf(day);
            setPlanDraft(null);
            setEditingPlan(null);
            setScreen("plan-form");
          })}
          onEditPlan={(plan) => requestLeave(() => {
            setNewDayOf(null);
            setPlanDraft(null);
            setEditingPlan(plan);
            setScreen("plan-form");
          })}
        />
      );
    }

    if (screen === "plan-form") {
      const closePlanForm = () => {
        setPlanDraft(null);
        setEditingPlan(null);
        setNewDayOf(null);
        setScreen(editingProgramId ? "plan-edit" : "plans");
        if (!editingProgramId) setActiveTab("plans");
      };
      return (
        <PlanFormScreen
          editingPlan={editingPlan}
          initialDraft={planDraft}
          newDayOf={newDayOf}
          onBack={() => requestLeave(closePlanForm)}
          onSaved={() => {
            // The first day saved makes a new plan a real one (ADR 070).
            setDraftProgramName(null);
            closePlanForm();
          }}
          onCreateNewExercise={(draft) => {
            setPlanDraft(draft);
            setAddExerciseOrigin("plan-form");
            setScreen("add-exercise");
          }}
          onOpenWorkout={(workoutId) => {
            setPlanDraft(null);
            setEditingPlan(null);
            setSelectedWorkoutId(workoutId);
            setScreen("workout-detail");
          }}
        />
      );
    }

    switch (screen) {
      case "home":
        return (
          <HomeScreen
            onSelectWorkout={(workoutId) => {
              setSelectedWorkoutId(workoutId);
              setScreen("workout-detail");
            }}
            onNewWorkout={handleAddWorkoutClick}
            onStartPlan={(plan) => void handleStartFromPlan(plan)}
            onOpenPlans={() => changeTab("plans")}
          />
        );
      // Historia and Statystyki are two views of the Treningi tab (ADR 057).
      case "trainings":
        return (
          <>
            <TrainingsSwitch value="trainings" onChange={changeTab} />
            {renderTrainingsScreen()}
          </>
        );
      case "exercises":
        return (
          <ExercisesScreen
            onAddExercise={() => {
              setAddExerciseOrigin("exercises");
              setScreen("add-exercise");
            }}
            onOpenExercise={(id) => openExercise(id, "exercises")}
          />
        );
      case "stats":
        return (
          <>
            <TrainingsSwitch value="stats" onChange={changeTab} />
            <StatsScreen
              onOpenExerciseDetails={(exerciseId) => openExercise(exerciseId, "stats")}
              onOpenGymWeights={() => setScreen("gym-weights")}
            />
          </>
        );
      case "plans":
        return (
          <PlansScreen
            onStartWorkout={handleStartFromPlan}
            onCreatePlan={(name) => {
              // "+ Nowy plan" (ADR 070): "Edytuj plan" of a new plan without days; nothing is saved until its first day.
              setEditingProgramId(crypto.randomUUID());
              setDraftProgramName(name);
              setScreen("plan-edit");
            }}
            onEditPlan={(plan) => {
              setPlanDraft(null);
              setEditingPlan(plan);
              setEditingProgramId(null);
              setScreen("plan-form");
            }}
            onEditProgram={(programId) => {
              setEditingProgramId(programId);
              setDraftProgramName(null);
              setScreen("plan-edit");
            }}
          />
        );
      case "menu":
        return (
          <MenuScreen
            theme={theme}
            setTheme={setTheme}
            onOpenAccount={() => setScreen("account")}
            onOpenTraining={() => setScreen("training-settings")}
            onOpenClients={() => changeTab("clients")}
          />
        );
      case "clients":
        return <CoachPanel key={clientsVisit} requestLeave={requestLeave} />;
      default:
        return renderTrainingsScreen();
    }
  };

  return (
    <MainLayout
      topBanner={
        (
          <>
            <ToastHost />
            {!isOnline && <ConnectionStatusBanner />}
            <UpdateBanner />
            <SyncStatusChip
              pending={pendingSyncCount}
              online={isOnline}
              onOpenMenu={MAIN_SCREENS.includes(screen) ? () => setIsDrawerOpen(true) : undefined}
            />
            {failedSyncOperations.length > 0 && (
              <SyncFailureBanner
                operations={failedSyncOperations}
                onRetry={syncNow}
                onDismiss={dismissSyncFailures}
                isOnline={isOnline}
              />
            )}
          </>
        )
      }
      drawer={
        <NavigationDrawer
          isOpen={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
          onOpen={() => setIsDrawerOpen(true)}
          activeTab={activeTab}
          onNavigate={changeTab}
          theme={theme}
          setTheme={setTheme}
        />
      }
      bottomBar={
        // The open active workout has its own bottom bar with its actions instead of the tabs (#206).
        // Compared by the resolved workout: a workout started offline keeps its temp id here after sync swaps in the
        // server id, and the tabs would then stack on top of the action bar.
        screen === "workout-detail" && !!activeWorkoutId && !!selectedWorkoutId &&
        (selectedWorkoutId === activeWorkoutId || getWorkout(selectedWorkoutId)?.id === activeWorkoutId) ? null : (
        <BottomNavigation
          activeTab={activeTab}
          onTabChange={changeTab}
          onAddWorkout={handleAddWorkoutClick}
          isWorkoutDetail={screen === "workout-detail"}
          hasActiveWorkout={!!workoutStartedAt}
          workoutStartedAt={workoutStartedAt}
        />
        )
      }
    >
      {renderScreen()}
      {leaveDialog}

      {isWorkoutFormOpen && (
        <WorkoutFormModal
          onClose={() => setIsWorkoutFormOpen(false)}
          onSubmit={handleCreateWorkout}
        />
      )}

      <CoachInviteLink />
      <PlanChangedDialog
        isOnline={isOnline}
        // Until the local data is read a running workout is not known yet.
        isTraining={isLoading || !!workoutStartedAt}
        refresh={() => Promise.all([refetchAll(), refreshUser()])}
        onOpenPlans={() => changeTab("plans")}
      />

      {staleWorkout && (
        <StaleWorkoutDialog
          workout={staleWorkout}
          onComplete={handleCompleteStaleWorkout}
          onDismiss={handleDismissStaleWorkout}
        />
      )}
    </MainLayout>
  );
}
