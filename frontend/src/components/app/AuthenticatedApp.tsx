import { dayTitle } from "@/utils/planDays";
import { useEffect, useRef, useState } from "react";
import type { Theme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/data";
import type { TabType, Screen, SettingsPart, Workout, WorkoutPlan } from "@/types";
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
  SideNavigation,
} from "@/components";
import {
  HomeScreen,
  TrainingsScreen,
  TrainingsSwitch,
  WorkoutDetailScreen,
  WorkoutFormModal,
  useTimerOfWorkout,
} from "@/features/workouts";
import {
  ExercisesScreen,
  AddExerciseScreen,
  EditExerciseScreen,
  exerciseDeleteImpact,
  useOfflinePhotos,
} from "@/features/exercises";
import { visibleTo } from "@/features/exercises/musclePick";
import { ArticleScreen, KnowledgeScreen } from "@/features/knowledge";
import { MyMachinesScreen } from "@/features/machines";
import { StatsScreen, StatsExerciseDetailScreen, GymWeightsScreen } from "@/features/stats";
import { PlansScreen, PlanEditScreen, PlanFormScreen, PlanWorkspace, appendExercise, copyBuiltInPlan, startWorkoutFromPlan, type PlanDraft } from "@/features/plans";
import { AdminPanel } from "@/features/admin";
import { personToReopen, returnsToPanel, VIEW_ENDED, viewedUserId } from "@/utils/viewAs";
import { useAdminPlace } from "@/utils/adminPlace";
import { AdminNavigation, type AdminTab } from "@/components/navigation/AdminNavigation";
import { AdminBar } from "./AdminBar";
import { ViewBanner } from "./ViewBanner";
import { MenuScreen, AccountScreen, TrainingSettingsScreen } from "@/features/menu";
import { useFeedbackQueue } from "@/features/feedback";
import { LoadingData } from "./LoadingData";
import { CoachInviteLink, CoachPanel, PlanChangedCard, SettingsChangedCard, useCoachNotices } from "@/features/coach";
import { BodyWeightScreen } from "@/features/bodyWeight";
import { useBackLayer } from "@/hooks/useBackLayer";
import { useLeaveGuard } from "@/hooks/useLeaveGuard";
import { useWide } from "@/hooks/useWide";
import { useViewScroll } from "@/hooks/useViewScroll";
import { preloadScreens } from "@/utils/lazyScreen";
import { PLAN_GONE } from "@/utils/planGone";
import { showToast } from "@/utils/toast";
import { ToastHost } from "./ToastHost";
import { SyncFailureBanner } from "./SyncFailureBanner";
import { ConnectionStatusBanner } from "./ConnectionStatusBanner";
import { SyncStatusChip } from "./SyncStatusChip";
import { UpdateBanner } from "./UpdateBanner";
import { ScreenSlide } from "./ScreenSlide";
import { homeGymId } from "@/utils/machineRatio";
import { unitsFromHistory } from "@/utils/weightUnit";
import { setUnitsFromHistory } from "@/utils/weightUnitStore";
import { RunningWorkoutDialog } from "./RunningWorkoutDialog";
import { StaleWorkoutDialog } from "./StaleWorkoutDialog";
import { Tour } from "./Tour";
import { useTour } from "./useTour";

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
    deleteWorkout,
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
    createPlan,
    duplicatePlan,
  } = useData();
  const [adminPersonId, setAdminPersonId] = useState<string | null>(null);
  // "Zakończ" of a view as another person ends where it began.
  useEffect(() => {
    const back = returnsToPanel();
    if (back) {
      setAdminPersonId(personToReopen());
      setActiveTab("menu");
      setScreen("admin");
    }
    if (back === "ended") showToast(VIEW_ENDED);
    // Once per page load: the mark is read and removed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useFeedbackQueue(isOnline, lastSync);
  useTimerOfWorkout(isLoading, getWorkout);
  useEffect(() => setUnitsFromHistory(unitsFromHistory(workouts, homeGymId(authUser?.defaultGymId ?? null, workouts))), [workouts, authUser?.defaultGymId]);
  useOfflinePhotos({
    plans,
    activePlanKey: authUser?.activePlanKey ?? null,
    exercises,
    activeWorkout: (activeWorkoutId && getWorkout(activeWorkoutId)) || null,
    isOnline,
  });

  // Filters of the tab screens, which unmount under a sub-screen (useKeptState).
  const [keptState] = useState(() => new Map<string, unknown>());
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);
  const [editingPlan, setEditingPlan] = useState<WorkoutPlan | null>(null);
  const wide = useWide();
  // The three-column planner (ADR 095), chosen when a plan is opened: narrowing the window must not drop its changes.
  const [planner, setPlanner] = useState(false);
  // The workout shown beside the history on a computer; null = the newest.
  const [historyPick, setHistoryPick] = useState<string | null>(null);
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
    "workout-detail" | "plan-form" | "exercises" | "admin"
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
  const [exerciseDetailOrigin, setExerciseDetailOrigin] = useState<"exercises" | "stats" | "home">("stats");
  const [adminTab, setAdminTab] = useState<AdminTab>("people");
  // A tab chosen while something is open in it goes back to its list.
  const [adminVisit, setAdminVisit] = useState(0);
  // The editor was opened in the admin's tools (ADR 132): it goes back there.
  const [fromPanel, setFromPanel] = useState(false);
  const leavePlans = () => {
    if (!fromPanel) {
      setScreen("plans");
      return setActiveTab("plans");
    }
    setFromPanel(false);
    setScreen("admin");
  };
  const closePlanEdit = () => {
    setEditingProgramId(null);
    setDraftProgramName(null);
    leavePlans();
  };
  const closePlanForm = () => {
    setPlanDraft(null);
    setEditingPlan(null);
    setNewDayOf(null);
    if (editingProgramId) setScreen("plan-edit");
    else leavePlans();
  };
  const openExercise = (exerciseId: string, origin: typeof exerciseDetailOrigin) => {
    setSelectedStatsExerciseId(exerciseId);
    setExerciseDetailOrigin(origin);
    setScreen("stats-exercise-detail");
  };
  const [settingsPart, setSettingsPart] = useState<SettingsPart>("hints");
  // Waga opens from Start, Ustawienia → Cel i waga and an exercise's stats (ADR 039, 053); back returns there.
  type BodyWeightOrigin = "home" | "training-settings" | "stats-exercise-detail";
  const [bodyWeightOrigin, setBodyWeightOrigin] = useState<BodyWeightOrigin>("home");
  const openBodyWeight = (origin: BodyWeightOrigin) => {
    setBodyWeightOrigin(origin);
    setScreen("body-weight");
  };
  // Articles (ADR 112): the list opens from Start and Ustawienia, an article from Start or the list.
  const [articleId, setArticleId] = useState<string | null>(null);
  const [articleOrigin, setArticleOrigin] = useState<"home" | "knowledge">("home");
  const openArticle = (id: string, origin: "home" | "knowledge") => {
    setArticleId(id);
    setArticleOrigin(origin);
    setScreen("article");
  };
  /** "Wróć" of the open sub-screen, also run by the browser's back (ADR 077). Tab screens have none. */
  const goBack = () => {
    switch (screen) {
      case "workout-detail":
        // Back to the tab the workout was opened from (Start, Treningi, Plany).
        setSelectedWorkoutId(null);
        return setScreen(activeTab);
      case "add-exercise":
        return requestLeave(() => {
          if (addExerciseOrigin === "admin") setFromPanel(false);
          setScreen(addExerciseOrigin);
        });
      case "edit-exercise":
        return requestLeave(() => {
          setEditingExercise(null);
          setScreen("stats-exercise-detail");
        });
      case "stats-exercise-detail":
        setSelectedStatsExerciseId(null);
        return setScreen(exerciseDetailOrigin);
      case "gym-weights":
      case "my-machines":
        return setScreen("stats");
      case "knowledge":
        return setScreen(activeTab);
      case "article":
        return setScreen(articleOrigin);
      case "account":
        return requestLeave(() => setScreen("menu"));
      case "training-settings":
      case "admin":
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
    const planEdit = fromPanel ? 2 : 1;
    const planForm = editingProgramId ? planEdit + 1 : planEdit;
    switch (screen) {
      case "workout-detail":
      case "stats-exercise-detail":
      case "gym-weights":
      case "my-machines":
      case "knowledge":
      case "account":
      case "training-settings":
      case "admin":
        return 1;
      case "plan-edit":
        return planEdit;
      case "edit-exercise":
        return 2;
      case "body-weight":
        return bodyWeightOrigin === "home" ? 1 : 2;
      case "article":
        return articleOrigin === "home" ? 1 : 2;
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
  useBackLayer(screenDepth >= 4, goBack, "screen");
  const view = screen === "workout-detail" ? `${screen}-${selectedWorkoutId}` : screen === "stats-exercise-detail" ? `${screen}-${selectedStatsExerciseId}` : screen === "article" ? `${screen}-${articleId}` : screen;
  useViewScroll(view, screenDepth);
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
  // The check above reads the data kept on the device; a refresh may say the workout was finished or continued on another one (#628).
  const staleNow = staleWorkout && getWorkout(staleWorkout.id);
  const askAboutStale = !!staleNow && staleNow.status !== "COMPLETED" && Date.now() - computeWorkoutLastActivity(staleNow) > STALE_WORKOUT_MS;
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

  // One tap from a plan card. Default date = now, no gym. Another workout in progress is asked about (ADR 185); the same day is simply opened.
  // A built-in plan (the starter card) is a template: the workout runs on the user's own copy (ADR 058).
  const copyDeps = { plans, userId: authUser?.id ?? "", duplicatePlan, createPlan, activePlanKey: authUser?.activePlanKey, setActivePlanKey };
  const [startInstead, setStartInstead] = useState<WorkoutPlan | null>(null);
  const openActiveWorkout = () => {
    setStartInstead(null);
    setSelectedWorkoutId(activeWorkoutId);
    setScreen("workout-detail");
  };
  const handleSwitchWorkout = async () => {
    const plan = startInstead;
    setStartInstead(null);
    try {
      if (activeWorkout?.items.some((i) => i.sets.length > 0)) {
        await completeWorkout(activeWorkout.id, Math.max(0, Math.floor((computeWorkoutLastActivity(activeWorkout) - new Date(activeWorkout.createdAt).getTime()) / 1000)));
      } else if (activeWorkout) await deleteWorkout(activeWorkout.id);
    } catch {
      showToast("Nie udało się zakończyć treningu. Spróbuj ponownie.");
      return;
    }
    if (plan) await handleStartFromPlan(plan, true);
  };
  const handleStartFromPlan = async (plan: WorkoutPlan, switched = false) => {
    if (!switched && activeWorkout && activeWorkout.workoutPlanId !== plan.id) return setStartInstead(plan);
    try {
      const id = await startWorkoutFromPlan(plan, {
        activeWorkout: switched ? null : (activeWorkout ?? null),
        createWorkout,
        copy: copyDeps,
      });
      setSelectedWorkoutId(id);
      setScreen("workout-detail");
    } catch (error) {
      showToast(startError(error));
    }
  };

  // "Wybieram ten plan" (ADR 100): the whole plan becomes the user's own and active; no workout starts.
  const handleChoosePlan = async (firstDay: WorkoutPlan, fitted: ReadonlyMap<string, string[]> | null) => {
    try {
      await copyBuiltInPlan(firstDay, copyDeps, fitted);
      return true;
    } catch {
      showToast("Nie udało się zapisać planu. Spróbuj ponownie.");
      return false;
    }
  };

  // The other screens come once the first one has its data (#477).
  useEffect(() => {
    if (isLoading) return;
    const timer = window.setTimeout(() => void preloadScreens(), 3000);
    return () => window.clearTimeout(timer);
  }, [isLoading]);

  const renderTrainingsScreen = () => (
    <TrainingsScreen
      onNewWorkout={handleAddWorkoutClick}
      onSelectWorkout={(workoutId) => {
        setSelectedWorkoutId(workoutId);
        setScreen("workout-detail");
      }}
    />
  );

  /** Historia on a computer (ADR 095): the list and the chosen workout side by side, each scrolling on its own. */
  const renderHistory = () => {
    const chosen = historyPick ? getWorkout(historyPick) : undefined;
    const shown = chosen ?? workouts.filter((w) => w.status === "COMPLETED").sort((a, b) => b.workoutDate.localeCompare(a.workoutDate))[0];
    return (
      <div className="grid grid-cols-[minmax(340px,440px)_minmax(0,1fr)] h-full">
        <div className="min-h-0 overflow-y-auto gg-scroll" style={{ borderRight: "1px solid var(--gg-border)" }}>
          <TrainingsScreen
            onNewWorkout={handleAddWorkoutClick}
            selectedId={shown?.id}
            onSelectWorkout={(id) => {
              if (getWorkout(id)?.status === "COMPLETED") return setHistoryPick(id);
              setSelectedWorkoutId(id);
              setScreen("workout-detail");
            }}
          />
        </div>
        <div data-scroller className="min-h-0 overflow-y-auto gg-scroll pb-8">
          {shown && (
            <WorkoutDetailScreen
              key={shown.id}
              embedded
              workoutId={shown.id}
              onBack={() => setHistoryPick(null)}
              onCreateNewExercise={() => {
                setSelectedWorkoutId(shown.id);
                setAddExerciseOrigin("workout-detail");
                setScreen("add-exercise");
              }}
              pendingExerciseId={null}
              onExerciseAdded={() => undefined}
            />
          )}
        </div>
      </div>
    );
  };

  /** Opens a plan's editor: the whole plan when it has days. */
  const editProgram = (programId: string, panel = false) => {
    setPlanner(wide);
    setFromPanel(panel);
    setEditingPlan(null);
    setEditingProgramId(programId);
    setDraftProgramName(null);
    setScreen("plan-edit");
  };
  const editPlan = (plan: WorkoutPlan, panel = false) => {
    setPlanner(wide);
    setFromPanel(panel);
    setPlanDraft(null);
    setEditingPlan(plan);
    setEditingProgramId(null);
    setScreen("plan-form");
  };
  const inAdmin = screen === "admin" || (fromPanel && (screen === "plan-edit" || screen === "plan-form" || screen === "add-exercise"));
  /** Another tab of the admin's tools, or null = out of them. */
  const goAdmin = (tab: AdminTab | null) =>
    requestLeave(() => {
      setFromPanel(false);
      setEditingProgramId(null);
      setDraftProgramName(null);
      setEditingPlan(null);
      setPlanDraft(null);
      setNewDayOf(null);
      if (!tab) return setActiveTab("menu");
      setAdminTab(tab);
      setAdminVisit((n) => n + 1);
      setScreen("admin");
    });
  const inPlanEditor = screen === "plan-edit" || screen === "plan-form";
  const editedPlan = !inPlanEditor ? undefined : editingProgramId ? plans.find((p) => p.programId === editingProgramId) : (editingPlan ?? undefined);
  const readyPlan = editedPlan?.creatorUserId === null ? editedPlan : undefined;
  const sharedExercise = screen === "edit-exercise" && editingExercise && visibleTo(editingExercise, "") ? editingExercise : undefined;
  useAdminPlace(!authUser?.isAdmin ? null : readyPlan
    ? { name: `plan ${readyPlan.programName ?? readyPlan.name}`, editing: true, forAll: true }
    : sharedExercise ? { name: sharedExercise.name, editing: true, forAll: true }
    : fromPanel && screen === "add-exercise" ? { name: "nowe ćwiczenie", editing: true, doing: "Dodajesz", forAll: true }
    : fromPanel && inPlanEditor && draftProgramName !== null ? { name: `plan ${draftProgramName}`, editing: true, doing: "Dodajesz", forAll: true } : null);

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
          forAll={fromPanel}
          onBack={goBack}
          // A failure propagates so the form stays open with the server's text (DataContext rolls back).
          onAddExercise={async (data) => {
            const newExercise = await createExercise(data);
            if (addExerciseOrigin === "workout-detail") {
              setPendingExerciseAdd(newExercise.id);
            } else if (addExerciseOrigin === "plan-form") {
              setPlanDraft((d) => d && appendExercise(d, newExercise));
            } else if (addExerciseOrigin === "admin") {
              // The list opens on the new one.
              keptState.set("admin.exerciseFilter", "shared");
              keptState.set("admin.exercises", data.name);
              setFromPanel(false);
              showToast("Dodano ćwiczenie");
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
              showToast(error instanceof Error ? error.message : "Nie udało się usunąć ćwiczenia");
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

    if (screen === "my-machines") {
      return <MyMachinesScreen onBack={goBack} />;
    }

    if (screen === "gym-weights") {
      return <GymWeightsScreen onBack={goBack} onOpenExercise={(id) => openExercise(id, "stats")} />;
    }

    if (screen === "knowledge") {
      return <KnowledgeScreen onBack={goBack} onOpen={(id) => openArticle(id, "knowledge")} />;
    }

    if (screen === "article" && articleId) {
      return <ArticleScreen id={articleId} onBack={goBack} onOpen={(id) => openArticle(id, articleOrigin)} />;
    }

    if (screen === "account") {
      return <AccountScreen onBack={goBack} />;
    }

    if (screen === "admin") {
      return (
        <AdminPanel
          key={adminVisit}
          tab={adminTab}
          requestLeave={requestLeave}
          onCreatePlan={(name) => {
            editProgram(crypto.randomUUID(), true);
            setDraftProgramName(name);
          }}
          onAddExercise={() => {
            setFromPanel(true);
            setAddExerciseOrigin("admin");
            setScreen("add-exercise");
          }}
          onEditPlan={(g) => (g.programId ? editProgram(g.programId, true) : editPlan(g.days[0]!, true))}
          openPersonId={adminPersonId}
          onPersonOpened={() => setAdminPersonId(null)}
        />
      );
    }

    if (screen === "training-settings") {
      return <TrainingSettingsScreen part={settingsPart} onBack={goBack} onOpenBodyWeight={() => openBodyWeight("training-settings")} />;
    }

    if (screen === "body-weight") {
      return <BodyWeightScreen onBack={goBack} />;
    }

    if (planner && ((screen === "plan-edit" && editingProgramId) || (screen === "plan-form" && editingPlan))) {
      return (
        <PlanWorkspace
          target={screen === "plan-edit" ? { programId: editingProgramId! } : { planId: editingPlan!.id }}
          draftName={draftProgramName}
          asReady={fromPanel}
          onBack={goBack}
          onCreated={() => setDraftProgramName(null)}
          onOpenWorkout={(workoutId) =>
            requestLeave(() => {
              closePlanEdit();
              setEditingPlan(null);
              setSelectedWorkoutId(workoutId);
              setScreen("workout-detail");
            })}
        />
      );
    }

    if (screen === "plan-edit" && editingProgramId) {
      return (
        <PlanEditScreen
          programId={editingProgramId}
          draftName={draftProgramName}
          asReady={fromPanel}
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
          // The store's copy: the plan may have just been renamed on "Edytuj plan".
          editingPlan={editingPlan && (plans.find((p) => p.id === editingPlan.id) ?? editingPlan)}
          initialDraft={planDraft}
          newDayOf={newDayOf}
          asReady={fromPanel}
          onBack={goBack}
          onSaved={() => {
            // The first day saved makes a new plan a real one (ADR 070).
            setDraftProgramName(null);
            if (readyPlan || fromPanel) showToast("Zapisano. Zmianę zobaczą wszyscy.");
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
            onChoosePlan={handleChoosePlan}
            onOpenPlans={() => changeTab("plans")}
            onOpenArticle={(id) => openArticle(id, "home")}
            onOpenKnowledge={() => setScreen("knowledge")}
            onOpenExercise={(id) => openExercise(id, "home")}
            onOpenStats={() => changeTab("stats")}
            coachNews={
              <>
                <PlanChangedCard notices={coachNews.notices} onAccept={coachNews.onAccept} />
                <SettingsChangedCard notices={coachNews.settingsNotices} onAccept={coachNews.onAcceptSettings} />
              </>
            }
          />
        );
      // Historia and Statystyki are two views of the Treningi tab (ADR 057).
      case "trainings":
        if (wide) return renderHistory();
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
              onNewWorkout={handleAddWorkoutClick}
              onOpenExerciseDetails={(exerciseId) => openExercise(exerciseId, "stats")}
              onOpenGymWeights={() => setScreen("gym-weights")}
              onOpenMyMachines={() => setScreen("my-machines")}
            />
          </>
        );
      case "plans":
        return (
          <PlansScreen
            onStartWorkout={(plan) => handleStartFromPlan(plan)}
            onContinueWorkout={activeWorkout ? openActiveWorkout : undefined}
            onCreatePlan={(name) => {
              // "+ Nowy plan" (ADR 070): "Edytuj plan" of a new plan without days; nothing is saved until its first day.
              setPlanner(wide);
              setFromPanel(false);
              setEditingProgramId(crypto.randomUUID());
              setDraftProgramName(name);
              setScreen("plan-edit");
            }}
            // The computer planner takes a plan with days whole: given one day, it would save it without the plan's name.
            onEditPlan={(plan) => (wide && plan.programId ? editProgram(plan.programId) : editPlan(plan))}
            onEditProgram={(programId) => editProgram(programId)}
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
            onOpenTraining={(part) => {
              setSettingsPart(part);
              setScreen("training-settings");
            }}
            onOpenAdmin={() => setScreen("admin")}
            onOpenKnowledge={() => setScreen("knowledge")}
            onOpenClients={() => changeTab("clients")}
          />
        );
      case "clients":
        return <CoachPanel key={clientsVisit} requestLeave={requestLeave} />;
      default:
        return renderTrainingsScreen();
    }
  };

  // The open active workout has its own bottom bar with its actions instead of the tabs (#206).
  // Compared by the resolved workout: a workout started offline keeps its temp id here after sync swaps in the
  // server id, and the tabs would then stack on top of the action bar.
  const inActiveWorkout =
    screen === "workout-detail" && !!activeWorkoutId && !!selectedWorkoutId &&
    (selectedWorkoutId === activeWorkoutId || getWorkout(selectedWorkoutId)?.id === activeWorkoutId);

  // The guide for a new user (ADR 100).
  const tour = useTour(
    isLoading ? undefined : authUser?.id,
    {
      place: screen === "home" || screen === "plans" || screen === "exercises" || screen === "trainings" || screen === "stats" ? screen : screen === "menu" ? "settings" : screen === "training-settings" && settingsPart === "hints" ? "training" : MAIN_SCREENS.includes(screen) ? "tab" : inActiveWorkout ? "workout" : screen === "plan-form" || (planner && screen === "plan-edit") ? "day" : screen === "plan-edit" ? "plan" : "other",
      finished: workouts.some((w) => w.status === "COMPLETED"),
      hasPlan: plans.some((p) => p.creatorUserId === authUser?.id),
      started: workouts.length > 0,
      active: !!activeWorkout,
      exercises: activeWorkout?.items.length ?? 0,
      sets: activeWorkout?.items.reduce((n, i) => n + i.sets.length, 0) ?? 0,
    },
    changeTab,
    handleAddWorkoutClick,
  );

  const syncChip = (
    <SyncStatusChip
      pending={pendingSyncCount}
      online={isOnline}
      className={wide ? "justify-center min-[1400px]:justify-start min-[1400px]:px-3 py-1" : undefined}
      onOpenMenu={!wide && MAIN_SCREENS.includes(screen) ? () => setIsDrawerOpen(true) : undefined}
    />
  );

  return (
    <KeptStateContext.Provider value={keptState}>
    <ScreenSlide view={view} depth={screenDepth} />
    <MainLayout
      topBanner={
        (
          <>
            <ToastHost />
            <AdminBar onExit={inAdmin ? () => goAdmin(null) : undefined} />
            {viewedUserId && <ViewBanner name={authUser?.firstName ?? ""} />}
            {/* In a workout the chip says it already, and the number pad needs the room (#479). */}
            {!isOnline && screen !== "workout-detail" && <ConnectionStatusBanner />}
            <UpdateBanner />
            {!wide && syncChip}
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
      sidebar={
        wide && (inAdmin ? <AdminNavigation side active={adminTab} onChange={goAdmin} /> : (
          <SideNavigation
            activeTab={activeTab}
            onNavigate={changeTab}
            onTrain={handleAddWorkoutClick}
            activeWorkout={activeWorkout}
            status={syncChip}
            synced={isOnline && pendingSyncCount === 0}
            onRunTour={tour.run}
          />
        ))
      }
      floatingBar={!wide || inActiveWorkout}
      drawer={
        !wide && <NavigationDrawer
          isOpen={isDrawerOpen}
          onOpen={() => setIsDrawerOpen(true)}
          onClose={() => setIsDrawerOpen(false)}
          activeTab={activeTab}
          onNavigate={changeTab}
          theme={theme}
          setTheme={setTheme}
          onRunTour={tour.run}
        />
      }
      bottomBar={
        wide || inActiveWorkout ? null : inAdmin ? <AdminNavigation active={adminTab} onChange={goAdmin} /> : (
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
      {isLoading ? <LoadingData /> : renderScreen()}
      {tour.step && <Tour step={tour.step} count={tour.count} last={tour.last} onUsed={tour.used} onNext={tour.next} onSkip={tour.skip} />}
      {leaveDialog}

      {isWorkoutFormOpen && (
        <WorkoutFormModal
          onClose={() => setIsWorkoutFormOpen(false)}
          onOpenPlans={() => {
            setIsWorkoutFormOpen(false);
            keptState.set("plans.tab", "builtin");
            changeTab("plans");
          }}
          onChoosePlan={handleChoosePlan}
          onSubmit={handleCreateWorkout}
        />
      )}

      <CoachInviteLink />

      {startInstead && activeWorkout && (
        <RunningWorkoutDialog running={activeWorkout} next={dayTitle(startInstead)} onBack={openActiveWorkout} onSwitch={() => void handleSwitchWorkout()} onClose={() => setStartInstead(null)} />
      )}

      {staleWorkout && askAboutStale && (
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
