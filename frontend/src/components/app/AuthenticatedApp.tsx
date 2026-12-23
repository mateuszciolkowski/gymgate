import { useEffect, useRef, useState } from "react";
import type { Theme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/data";
import type { TabType, Screen, Workout, WorkoutPlan } from "@/types";
import type { Exercise } from "@/types";
import { KeptStateContext } from "@/hooks/useKeptState";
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
import { PlansScreen, PlanEditScreen, PlanFormScreen, appendExercise, startWorkoutFromPlan, type PlanDraft } from "@/features/plans";
import { MenuScreen, AccountScreen, TrainingSettingsScreen } from "@/features/menu";
import { useFeedbackQueue } from "@/features/feedback";
import { CoachInviteLink, CoachPanel, forgetIsCoach, PlanChangedCard, useCoachNotices } from "@/features/coach";
import { BodyWeightScreen } from "@/features/bodyWeight";
import { useBackLayer } from "@/hooks/useBackLayer";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { useViewScroll } from "@/hooks/useViewScroll";
import { PLAN_GONE } from "@/utils/planGone";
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
  followSystem: boolean;
  setFollowSystem: (on: boolean) => void;
}

/** Main (tab) screens show the ☰ button in the top strip (#141); sub-screens have their back button. */
const MAIN_SCREENS: readonly Screen[] = ["home", "trainings", "exercises", "stats", "plans", "menu", "clients"];

const startError = (error: unknown) => (error instanceof Error && error.message === PLAN_GONE ? PLAN_GONE : "Nie udało się utworzyć treningu");

export function AuthenticatedApp({
  activeTab,
  setActiveTab,
  screen,
  setScreen,
  theme,
  setTheme,
  followSystem,
  setFollowSystem,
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

  // Filters of the tab screens, which unmount under a sub-screen (useKeptState).
  const [keptState] = useState(() => new Map<string, unknown>());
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
  const closePlanForm = () => {
    setPlanDraft(null);
    setEditingPlan(null);
    setNewDayOf(null);
    setScreen(editingProgramId ? "plan-edit" : "plans");
    if (!editingProgramId) setActiveTab("plans");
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
  /** "Wróć" of the open sub-screen, also run by the browser's back (ADR 077). Tab screens have none. */
  const goBack = () => {
    switch (screen) {
      case "workout-detail":
        // Back to the tab the workout was opened from (Start, Treningi, Plany).
        setSelectedWorkoutId(null);
        return setScreen(activeTab);
      case "add-exercise":
        return requestLeave(() => setScreen(addExerciseOrigin));
      case "edit-exercise":
        return requestLeave(() => {
          setEditingExercise(null);
          setScreen("stats-exercise-detail");
        });
      case "stats-exercise-detail":
        setSelectedStatsExerciseId(null);
        return setScreen(exerciseDetailOrigin);
      case "gym-weights":
        return setScreen("stats");
      case "account":
        return requestLeave(() => setScreen("menu"));
      case "training-settings":
        return setScreen("menu");
      case "body-weight":
        return setScreen(bodyWeightOrigin);
      case "plan-edit":
        return requestLeave(closePlanEdit);
      case "plan-form":
        return requestLeave(closePlanForm);
      default:
        return undefined;
    }
  };
  /** How many screens deep the open one is under its tab: one step of "back" each. */
  const screenDepth = ((): number => {
    const planForm = editingProgramId ? 2 : 1;
    switch (screen) {
      case "workout-detail":
      case "stats-exercise-detail":
      case "gym-weights":
      case "account":
      case "training-settings":
      case "plan-edit":
        return 1;
      case "edit-exercise":
        return 2;
      case "body-weight":
        return bodyWeightOrigin === "home" ? 1 : 2;
      case "plan-form":
        return planForm;
      case "add-exercise":
        return addExerciseOrigin === "exercises" ? 1 : addExerciseOrigin === "plan-form" ? planForm + 1 : 2;
      default:
        return 0;
    }
  })();
  useBackLayer(activeTab !== "home", () => changeTab("home"), "tab");
  useBackLayer(screenDepth >= 1, goBack, "screen");
  useBackLayer(screenDepth >= 2, goBack, "screen");
  useBackLayer(screenDepth >= 3, goBack, "screen");
  useViewScroll(
    screen === "workout-detail" ? `${screen}-${selectedWorkoutId}` : screen === "stats-exercise-detail" ? `${screen}-${selectedStatsExerciseId}` : screen,
    screenDepth,
  );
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

  const storedActive = activeWorkoutId ? getWorkout(activeWorkoutId) : null;
  const activeWorkout = storedActive && storedActive.status !== "COMPLETED" ? storedActive : null;
  const coachNews = useCoachNotices({
    isOnline,
    // Until the local data is read a running workout is not known yet.
    isTraining: isLoading || !!activeWorkout,
    refresh: () => Promise.all([refetchAll(), refreshUser()]),
  });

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

  const handleAddWorkoutClick = () =>
    requestLeave(() => {
      if (activeWorkout && activeWorkout.status !== "COMPLETED") {
        setSelectedWorkoutId(activeWorkoutId);
        setScreen("workout-detail");
      } else {
        setIsWorkoutFormOpen(true);
      }
    });

  const handleCreateWorkout = async (data: {
    workoutName?: string;
    gymName?: string;
    gymId?: string | null;
    workoutDate: string;
    workoutPlanId?: string;
  }) => {
    try {
      const newWorkout = await createWorkout(data);
      setIsWorkoutFormOpen(false);
      setSelectedWorkoutId(newWorkout.id);
      setScreen("workout-detail");
    } catch (error) {
      showToast(startError(error));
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
        copy: { plans, userId: authUser?.id ?? "", duplicatePlan, activePlanKey: authUser?.activePlanKey, setActivePlanKey },
      });
      setSelectedWorkoutId(id);
      setScreen("workout-detail");
    } catch (error) {
      showToast(startError(error));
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
          onBack={goBack}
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
          onBack={goBack}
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
          onBack={goBack}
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
          onBack={goBack}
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
      return <GymWeightsScreen onBack={goBack} onOpenExercise={(id) => openExercise(id, "stats")} />;
    }

    if (screen === "account") {
      return <AccountScreen onBack={goBack} />;
    }

    if (screen === "training-settings") {
      return <TrainingSettingsScreen onBack={goBack} onOpenBodyWeight={() => openBodyWeight("training-settings")} />;
    }

    if (screen === "body-weight") {
      return <BodyWeightScreen onBack={goBack} />;
    }

    if (screen === "plan-edit" && editingProgramId) {
      return (
        <PlanEditScreen
          programId={editingProgramId}
          draftName={draftProgramName}
          onBack={goBack}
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
      return (
        <PlanFormScreen
          editingPlan={editingPlan}
          initialDraft={planDraft}
          newDayOf={newDayOf}
          onBack={goBack}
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
            coachNews={<PlanChangedCard {...coachNews} />}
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
            followSystem={followSystem}
            setFollowSystem={setFollowSystem}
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
    <KeptStateContext.Provider value={keptState}>
    <MainLayout
      topBanner={
        (
          <>
            <ToastHost />
            {/* In a workout the chip says it already, and the number pad needs the room (#479). */}
            {!isOnline && screen !== "workout-detail" && <ConnectionStatusBanner />}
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
          onOpen={() => setIsDrawerOpen(true)}
          onClose={() => setIsDrawerOpen(false)}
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
          activeWorkout={activeWorkout}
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

      {staleWorkout && (
        <StaleWorkoutDialog
          workout={staleWorkout}
          onComplete={handleCompleteStaleWorkout}
          onDismiss={handleDismissStaleWorkout}
        />
      )}
    </MainLayout>
    </KeptStateContext.Provider>
  );
}
