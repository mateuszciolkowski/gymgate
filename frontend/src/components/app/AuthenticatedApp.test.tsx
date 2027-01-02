// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useNavigation } from "@/hooks/useNavigation";
import type { TabType } from "@/types";
import { setFormDirty } from "@/utils/leaveGuard";
import { useKeptState } from "@/hooks/useKeptState";
import { startWorkoutFromPlan } from "@/features/plans";
import { AuthenticatedApp } from "./AuthenticatedApp";

/** A tab screen with a filter, for the exercises stub. */
function Filter() {
  const [on, setOn] = useKeptState("test.filter", false);
  return <button aria-pressed={on} onClick={() => setOn(true)}>filter</button>;
}

// Screens are stubs: these tests cover only AuthenticatedApp's navigation and error wiring.
type Props = Record<string, (...args: never[]) => unknown>;
const { props, stub, data, workouts } = vi.hoisted(() => {
  const props: Record<string, Props> = {};
  const stub = (name: string, render?: (p: Props) => ReactNode) => (p: Props) => {
    props[name] = p;
    return <div data-testid={name}>{render?.(p)}</div>;
  };
  const workouts: Record<string, { id: string; status: string; createdAt: string; updatedAt?: string; items: [] }> = {
    // Last touched days ago: the abandoned-workout dialog opens for it.
    w1: { id: "w1", status: "DRAFT", createdAt: "2026-12-15T10:00:00.000Z", updatedAt: "2026-12-15T10:30:00.000Z", items: [] },
    w2: { id: "w2", status: "COMPLETED", createdAt: "2026-12-14T10:00:00.000Z", items: [] },
  };
  const data = {
    createWorkout: vi.fn(),
    createExercise: vi.fn(),
    updateExercise: vi.fn(),
    deleteExercise: vi.fn(),
    resolveExerciseId: (id: string) => id,
    activeWorkoutId: "w1",
    // A workout started offline: the screen still holds temp_w1 after sync swapped in w1.
    getWorkout: (id: string) => workouts[id === "temp_w1" ? "w1" : id],
    completeWorkout: vi.fn(),
    deleteWorkout: vi.fn(),
    isLoading: false,
    failedSyncOperations: [],
    dismissSyncFailures: vi.fn(),
    syncNow: vi.fn(),
    isOnline: true,
    pendingSyncCount: 0,
    plans: [] as unknown[],
    exercises: [],
    workouts: [],
    lastSync: null,
  };
  return { props, stub, data, workouts };
});
vi.mock("@/contexts/data", () => ({ useData: () => data }));
const auth = vi.hoisted(() => ({ user: { id: "u1", isAdmin: false } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("@/features/admin", () => ({ AdminPanel: stub("admin") }));
vi.mock("@/utils/toast", () => ({ showToast: vi.fn(), showRetryToast: vi.fn() }));
vi.mock("@/components", () => ({
  MainLayout: ({ children, bottomBar, topBanner, sidebar }: { children: ReactNode; bottomBar: ReactNode; topBanner: ReactNode; sidebar: ReactNode }) => (
    <>
      {sidebar}
      {topBanner}
      <main>{children}</main>
      {bottomBar}
    </>
  ),
  BottomNavigation: ({ activeTab }: { activeTab: string }) => <nav data-testid="tabs">{activeTab}</nav>,
  NavigationDrawer: () => null,
  SideNavigation: ({ onNavigate }: { onNavigate: (tab: string) => void }) => <aside data-testid="side"><button onClick={() => onNavigate("trainings")}>side history</button><button onClick={() => onNavigate("plans")}>side plans</button></aside>,
}));
vi.mock("@/features/workouts", () => ({
  useTimerOfWorkout: () => undefined,
  HomeScreen: stub("home", (p) => p.coachNews as unknown as ReactNode),
  TrainingsScreen: stub("trainings", (p) => (
    <>
      <button onClick={() => p.onSelectWorkout("temp_w1" as never)}>open active</button>
      <button onClick={() => p.onSelectWorkout("w2" as never)}>open done</button>
    </>
  )),
  WorkoutDetailScreen: stub("workout-detail"),
  WorkoutFormModal: () => null,
  TrainingsSwitch: () => null,
}));
vi.mock("@/features/knowledge", () => ({ KnowledgeScreen: stub("knowledge"), ArticleScreen: stub("article") }));
vi.mock("@/features/exercises", () => ({
  ExercisesScreen: stub("exercises", () => <Filter />),
  AddExerciseScreen: stub("add-exercise"),
  EditExerciseScreen: stub("edit-exercise"),
  exerciseDeleteImpact: () => ({ workouts: 0, plans: 0 }),
  useOfflinePhotos: () => {},
}));
vi.mock("@/features/stats", () => ({
  StatsScreen: stub("stats", (p) => <button onClick={() => p.onOpenExerciseDetails("ex1" as never)}>open exercise</button>),
  StatsExerciseDetailScreen: stub("stats-exercise-detail", (p) => (
    <button onClick={() => p.onEdit({ id: "ex1", name: "Przysiad" } as never)}>edit</button>
  )),
}));
vi.mock("@/features/plans", () => ({ PlansScreen: stub("plans"), PlanFormScreen: stub("plan-form"), PlanEditScreen: stub("plan-edit"), PlanWorkspace: stub("plan-workspace"), appendExercise: vi.fn(), startWorkoutFromPlan: vi.fn() }));
vi.mock("@/features/menu", () => ({ MenuScreen: stub("menu"), AccountScreen: stub("account"), TrainingSettingsScreen: stub("training-settings") }));
vi.mock("@/features/feedback", () => ({ useFeedbackQueue: () => {} }));
vi.mock("@/features/coach", () => ({
  CoachInviteLink: () => null,
  CoachPanel: () => null,
  useCoachNotices: () => ({ notices: [], onAccept: () => {}, settingsNotices: [], onAcceptSettings: () => {} }),
  SettingsChangedCard: () => null,
  PlanChangedCard: () => <p>coach card</p>,
}));
vi.mock("./ToastHost", () => ({ ToastHost: () => null }));
vi.mock("./SyncFailureBanner", () => ({ SyncFailureBanner: () => null }));
vi.mock("./ConnectionStatusBanner", () => ({ ConnectionStatusBanner: () => <div>offline banner</div> }));
vi.mock("./SyncStatusChip", () => ({ SyncStatusChip: () => null }));
vi.mock("./UpdateBanner", () => ({ UpdateBanner: () => null }));
vi.mock("./StaleWorkoutDialog", () => ({
  StaleWorkoutDialog: stub("stale-dialog", (p) => <button onClick={() => p.onComplete()}>Zakończ trening</button>),
}));

function App({ tab }: { tab: TabType }) {
  const nav = useNavigation(tab);
  return <AuthenticatedApp {...nav} theme={"dark" as never} setTheme={() => {}} followSystem={false} setFollowSystem={() => {}} />;
}

const openEditFromStats = () => {
  render(<App tab="stats" />);
  fireEvent.click(screen.getByText("open exercise"));
  fireEvent.click(screen.getByText("edit"));
  expect(screen.getByTestId("edit-exercise")).toBeTruthy();
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AuthenticatedApp on a computer (ADR 095)", () => {
  let resize: (wide: boolean) => void = () => {};
  const desktop = () => {
    const q = { matches: true, addEventListener: (_: string, f: () => void) => void (resize = (w) => { q.matches = w; f(); }), removeEventListener: () => {} };
    vi.stubGlobal("matchMedia", () => q);
  };
  afterEach(() => vi.unstubAllGlobals());

  it("has the side menu instead of the tab bar, and Historia shows the chosen workout beside the list", () => {
    desktop();
    render(<App tab="trainings" />);
    expect(screen.getByTestId("side")).toBeTruthy();
    expect(screen.queryByTestId("tabs")).toBeNull();
    fireEvent.click(screen.getByText("open done"));
    expect(screen.getByTestId("trainings")).toBeTruthy();
    expect(props["workout-detail"].workoutId).toBe("w2");
    expect(props["workout-detail"].embedded).toBe(true);
  });

  it("opens the workout in progress on its own screen", () => {
    desktop();
    render(<App tab="trainings" />);
    fireEvent.click(screen.getByText("open active"));
    expect(screen.queryByTestId("trainings")).toBeNull();
    expect(props["workout-detail"].workoutId).toBe("w1");
  });

  it("one day of a ready plan opens the whole plan, so its name is kept (ADR 132)", () => {
    desktop();
    render(<App tab="plans" />);
    act(() => void props.plans.onEditPlan({ id: "d1", programId: "p1", creatorUserId: null } as never));
    expect(props["plan-workspace"].target).toEqual({ programId: "p1" });
  });

  it("a plan opened in the planner stays there when the window gets narrow", () => {
    desktop();
    render(<App tab="plans" />);
    act(() => void props.plans.onEditProgram("p1" as never));
    expect(props["plan-workspace"].target).toEqual({ programId: "p1" });
    act(() => resize(false));
    expect(screen.getByTestId("plan-workspace")).toBeTruthy();
    expect(screen.getByTestId("tabs")).toBeTruthy();
  });

  it("a phone keeps its own plan screens", () => {
    render(<App tab="plans" />);
    act(() => void props.plans.onEditProgram("p1" as never));
    expect(screen.getByTestId("plan-edit")).toBeTruthy();
    expect(screen.queryByTestId("side")).toBeNull();
  });
});

describe("AuthenticatedApp", () => {
  it("the coach's change is on Start only (ADR 079)", () => {
    render(<App tab="home" />);
    expect(screen.getByTestId("home").textContent).toBe("coach card");
    cleanup();
    render(<App tab="trainings" />);
    expect(screen.queryByText("coach card")).toBeNull();
  });

  it("hides the tab bar on the active workout, also when the screen still holds its temp id (#206)", () => {
    render(<App tab="trainings" />);
    fireEvent.click(screen.getByText("open active"));
    expect(screen.getByTestId("workout-detail")).toBeTruthy();
    expect(screen.queryByTestId("tabs")).toBeNull();
  });

  it("the offline banner stays out of a workout, where the chip already says it (#479)", () => {
    data.isOnline = false;
    render(<App tab="trainings" />);
    expect(screen.getByText("offline banner")).toBeTruthy();
    fireEvent.click(screen.getByText("open active"));
    expect(screen.queryByText("offline banner")).toBeNull();
    data.isOnline = true;
  });

  it("keeps the tab bar on a workout that is not the active one", () => {
    render(<App tab="trainings" />);
    fireEvent.click(screen.getByText("open done"));
    expect(screen.getByTestId("workout-detail")).toBeTruthy();
    expect(screen.getByTestId("tabs").textContent).toBe("trainings");
  });

  it("after deleting an exercise opened from Statystyki, returns to Statystyki with its tab active", async () => {
    data.deleteExercise.mockResolvedValue(undefined);
    openEditFromStats();
    await act(async () => {
      await props["edit-exercise"].onDelete();
    });
    expect(screen.getByTestId("stats")).toBeTruthy();
    expect(screen.getByTestId("tabs").textContent).toBe("stats");
  });

  it("a failed exercise save rejects, so the form stays open with the server's text", async () => {
    data.updateExercise.mockRejectedValue(new Error("Możesz edytować tylko własne ćwiczenia"));
    openEditFromStats();
    await expect(props["edit-exercise"].onUpdate("ex1" as never, {} as never)).rejects.toThrow("Możesz edytować tylko własne ćwiczenia");
    expect(screen.getByTestId("edit-exercise")).toBeTruthy();
  });

  it("a failed exercise create rejects, so the add form shows the server's text", async () => {
    data.createExercise.mockRejectedValue(new Error("Nazwa musi mieć co najmniej 3 znaki"));
    render(<App tab="exercises" />);
    act(() => void props.exercises.onAddExercise());
    await expect(props["add-exercise"].onAddExercise({} as never)).rejects.toThrow("Nazwa musi mieć co najmniej 3 znaki");
  });

  it("another day started while a workout runs asks first; one without a set is deleted, one with sets finished (ADR 185)", async () => {
    vi.mocked(startWorkoutFromPlan).mockResolvedValue({ id: "w2" } as never);
    render(<App tab="plans" />);
    const other = { id: "p2", name: "Dół A" } as never;
    await act(async () => void (await props.plans.onStartWorkout(other)));
    expect(startWorkoutFromPlan).not.toHaveBeenCalled();
    await act(async () => void fireEvent.click(screen.getByText("Zakończ i zacznij Dół A")));
    expect(data.deleteWorkout).toHaveBeenCalledWith("w1");
    expect(data.completeWorkout).not.toHaveBeenCalled();
    expect(startWorkoutFromPlan).toHaveBeenCalledWith(other, expect.objectContaining({ activeWorkout: null }));
    cleanup();

    workouts.w1.items = [{ sets: [{ createdAt: "2026-12-15T10:20:00.000Z", updatedAt: "2026-12-15T10:20:00.000Z" }] }] as never;
    render(<App tab="plans" />);
    await act(async () => void (await props.plans.onStartWorkout(other)));
    await act(async () => void fireEvent.click(screen.getByText("Zakończ i zacznij Dół A")));
    workouts.w1.items = [];
    expect(data.completeWorkout).toHaveBeenCalledWith("w1", expect.any(Number));
    expect(data.deleteWorkout).toHaveBeenCalledTimes(1);
    cleanup();

    render(<App tab="plans" />);
    act(() => void props.plans.onContinueWorkout());
    expect(props["workout-detail"].workoutId).toBe("w1");
  });

  it("the abandoned-workout dialog closes on the tap, without waiting for the network (#393)", async () => {
    data.completeWorkout.mockReturnValue(new Promise(() => {}));
    render(<App tab="trainings" />);
    fireEvent.click(screen.getByText("Zakończ trening"));
    expect(screen.queryByTestId("stale-dialog")).toBeNull();
    expect(data.completeWorkout).toHaveBeenCalledWith("w1", expect.any(Number));
  });

  it("the abandoned-workout dialog comes back when completing fails, so it can be retried", async () => {
    data.completeWorkout.mockRejectedValue(new Error("Nie udało się zapisać treningu"));
    render(<App tab="trainings" />);
    await act(async () => {
      fireEvent.click(screen.getByText("Zakończ trening"));
    });
    expect(screen.getByTestId("stale-dialog")).toBeTruthy();
  });

  it("the abandoned-workout dialog goes away when a refresh says the workout was finished elsewhere (#628)", () => {
    const { rerender } = render(<App tab="trainings" />);
    expect(screen.getByTestId("stale-dialog")).toBeTruthy();
    const { getWorkout } = data;
    data.getWorkout = (id) => ({ ...getWorkout(id), status: "COMPLETED" });
    try {
      rerender(<App tab="trainings" />);
      expect(screen.queryByTestId("stale-dialog")).toBeNull();
    } finally {
      data.getWorkout = getWorkout;
    }
  });

  it("the abandoned-workout dialog goes away when a refresh brings a set just saved elsewhere (#628)", () => {
    const { rerender } = render(<App tab="trainings" />);
    const { getWorkout } = data;
    data.getWorkout = (id) => ({ ...getWorkout(id), updatedAt: new Date().toISOString() });
    try {
      rerender(<App tab="trainings" />);
      expect(screen.queryByTestId("stale-dialog")).toBeNull();
    } finally {
      data.getWorkout = getWorkout;
    }
  });
});

describe("the browser's back (ADR 077)", () => {
  /** Lets our own history calls and their popstate settle. */
  const settle = () => act(() => new Promise((r) => setTimeout(r, 30)));
  const back = async () => {
    window.history.back();
    await settle();
  };
  const start = async (tab: TabType) => {
    await settle(); // the previous test's entries
    render(<App tab={tab} />);
    await settle();
  };

  it("goes one step at a time: exercise edit, exercise, its tab, Start", async () => {
    await start("stats");
    fireEvent.click(screen.getByText("open exercise"));
    fireEvent.click(screen.getByText("edit"));
    await settle();
    await back();
    expect(screen.getByTestId("stats-exercise-detail")).toBeTruthy();
    await back();
    expect(screen.getByTestId("stats")).toBeTruthy();
    await back();
    expect(screen.getByTestId("home")).toBeTruthy();
    expect(window.history.state?.ggDepth ?? 0).toBe(0);
  });

  it("a step closed with its own button takes its history entry with it", async () => {
    await start("stats");
    fireEvent.click(screen.getByText("open exercise"));
    await settle();
    expect(window.history.state.ggDepth).toBe(2);
    act(() => void props["stats-exercise-detail"].onBack());
    await settle();
    expect(window.history.state.ggDepth).toBe(1);
    await back();
    expect(screen.getByTestId("home")).toBeTruthy();
  });

  it("asks about unsaved input and stays when told to", async () => {
    await start("stats");
    fireEvent.click(screen.getByText("open exercise"));
    fireEvent.click(screen.getByText("edit"));
    await settle();
    const form = Symbol("form");
    setFormDirty(form, true);
    await back();
    expect(screen.getByText("Niezapisane zmiany")).toBeTruthy();
    await back(); // closes the question
    expect(screen.queryByText("Niezapisane zmiany")).toBeNull();
    expect(screen.getByTestId("edit-exercise")).toBeTruthy();
    setFormDirty(form, false);
    await back();
    expect(screen.getByTestId("stats-exercise-detail")).toBeTruthy();
  });

  it("opens a screen at its top and comes back to the same place on the list", async () => {
    await start("stats");
    const main = screen.getByRole("main");
    main.scrollTop = 900;
    fireEvent.scroll(main);
    fireEvent.click(screen.getByText("open exercise"));
    expect(main.scrollTop).toBe(0);
    await settle();
    await back();
    expect(main.scrollTop).toBe(900);
  });

  it("the next article starts at its top; back goes to the list, then to the tab it was opened from (ADR 112)", async () => {
    await start("menu");
    act(() => void props.menu.onOpenKnowledge());
    act(() => void props.knowledge.onOpen("plan" as never));
    await settle();
    const main = screen.getByRole("main");
    main.scrollTop = 900;
    fireEvent.scroll(main);
    act(() => void props.article.onOpen("sets" as never));
    expect(props.article.id).toBe("sets");
    expect(main.scrollTop).toBe(0);
    await settle();
    await back();
    expect(screen.getByTestId("knowledge")).toBeTruthy();
    await back();
    expect(screen.getByTestId("menu")).toBeTruthy();
  });

  it("a tab screen has its filters back after a sub-screen; the next login does not", async () => {
    await start("exercises");
    fireEvent.click(screen.getByText("filter"));
    act(() => void props.exercises.onOpenExercise("ex1" as never));
    await settle();
    expect(screen.queryByText("filter")).toBeNull();
    await back();
    expect(screen.getByText("filter").getAttribute("aria-pressed")).toBe("true");
    cleanup();
    await start("exercises");
    expect(screen.getByText("filter").getAttribute("aria-pressed")).toBe("false");
  });
});

describe("Narzędzia administratora (ADR 132)", () => {
  const bar = () => screen.getByTestId("admin-bar").textContent;
  const ready = { id: "d1", name: "FBW - A", programId: "p1", programName: "FBW", creatorUserId: null };
  afterEach(() => {
    data.plans = [];
    auth.user = { id: "u1", isAdmin: false };
  });

  it("has its own menu and bar, also in a plan's editor, and goes back to its list", () => {
    auth.user = { id: "u1", isAdmin: true };
    data.plans = [ready];
    render(<App tab="menu" />);
    act(() => void props.menu.onOpenAdmin());
    expect(screen.queryByTestId("tabs")).toBeNull();
    expect(bar()).toBe("Narzędzia administratoraWyjdź");
    fireEvent.click(screen.getByRole("button", { name: "Plany" }));
    expect(props.admin.tab).toBe("plans");
    act(() => void props.admin.onEditPlan({ programId: "p1", days: [ready] } as never));
    expect(bar()).toBe("Narzędzia administratoraEdytujesz: plan FBWBez zmian · Zmianę zobaczą wszyscyWyjdź");
    act(() => void props["plan-edit"].onEditPlan(ready as never));
    expect(screen.getByTestId("plan-form")).toBeTruthy();
    expect(screen.queryByTestId("tabs")).toBeNull();
    act(() => void props["plan-form"].onSaved());
    act(() => void props["plan-edit"].onBack());
    expect(props.admin.tab).toBe("plans");
    expect(screen.getByTestId("admin")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Wyjdź" }));
    expect(screen.getByTestId("tabs").textContent).toBe("menu");
    expect(screen.queryByTestId("admin-bar")).toBeNull();
  });

  it("adds a plan and an exercise for everybody without leaving", async () => {
    auth.user = { id: "u1", isAdmin: true };
    data.createExercise.mockResolvedValue({ id: "n" });
    render(<App tab="menu" />);
    act(() => void props.menu.onOpenAdmin());
    act(() => void props.admin.onCreatePlan("Push pull" as never));
    expect(props["plan-edit"]).toMatchObject({ asReady: true, draftName: "Push pull" });
    fireEvent.click(screen.getByRole("button", { name: "Ćwiczenia" }));
    expect(props.admin.tab).toBe("exercises");
    act(() => void props.admin.onAddExercise());
    expect(props["add-exercise"].forAll).toBe(true);
    await act(async () => void (await props["add-exercise"].onAddExercise({ name: "Superman" } as never)));
    expect(screen.getByTestId("admin")).toBeTruthy();
  });

  it("asks before another tab drops what is not saved", () => {
    auth.user = { id: "u1", isAdmin: true };
    render(<App tab="menu" />);
    act(() => void props.menu.onOpenAdmin());
    const form = Symbol("form");
    act(() => setFormDirty(form, true));
    fireEvent.click(screen.getByRole("button", { name: "Dziennik" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(props.admin.tab).toBe("people");
    act(() => setFormDirty(form, false));
  });

  it("the same plan opened from Plany goes back to Plany", () => {
    auth.user = { id: "u1", isAdmin: true };
    data.plans = [ready];
    render(<App tab="plans" />);
    act(() => void props.plans.onEditPlan(ready as never));
    expect(bar()).toContain("Zmieniasz jako administrator");
    expect(screen.getByTestId("tabs")).toBeTruthy();
    act(() => void props["plan-form"].onBack());
    expect(screen.getByTestId("plans")).toBeTruthy();
  });
});
