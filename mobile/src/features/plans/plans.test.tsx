import { Alert } from "react-native";
import { eq } from "drizzle-orm";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { HttpError, NetworkError } from "@/api";
import { planItems, plans, workoutItems, workoutSets, workouts } from "@/db/schema";
import { addItem, addSet, createPlan, createWorkout, getActiveWorkout, getPlan, getProfile, listAllPlans, setActivePlan, setPlanFavorite, startPlanVersion, updatePlan } from "@/db/repositories";
import { outboxOps, seedExercise, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import { operationSchema } from "@/sync/wireFixture";
import { hideToast, subscribeToast, type Toast } from "@/ui/toast";
import { renderThemed } from "@/ui/testUtils";
import { addAlternativeToDraft, clearDraft, getDraft, appendToDraft } from "./draftStore";
import { HISTORY_UNAVAILABLE_TEXT, loadPlanHistory, type KvStore } from "./planHistoryData";
import { PlanFormScreen } from "./PlanFormScreen";
import { PlanVersionsModal } from "./PlanVersionsModal";
import { PlansScreen } from "./PlansScreen";
import { ProgramEditScreen } from "./ProgramEditScreen";

jest.mock("react-native-keyboard-controller", () => jest.requireActual("react-native-keyboard-controller/jest"));
jest.mock("@shopify/flash-list", () => ({ FlashList: jest.requireActual("react-native").FlatList }));
// Dragging itself is covered by the Maestro flow; here the grip is a plain view.
jest.mock("react-native-gesture-handler", () => ({ GestureDetector: ({ children }: { children: unknown }) => children, usePanGesture: () => ({}) }));
jest.mock("expo-sqlite/kv-store", () => ({ __esModule: true, default: { getItemSync: () => null, setItemSync: () => undefined } }));
let mockUuid = 0;
jest.mock("expo-crypto", () => ({ randomUUID: () => `bbbbbbbb-0000-4000-8000-${String(++mockUuid).padStart(12, "0")}` }));
const mockRouter = { back: jest.fn(), canGoBack: () => true, replace: jest.fn(), push: jest.fn(), navigate: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useIsFocused: () => true, usePreventRemove: jest.fn() }));
const mockApi = { get: jest.fn(), post: jest.fn() };
const mockSession = { session: { api: mockApi } }; // stable: the history effect depends on it
const mockRequestSync = jest.fn();
const mockWorld: { ctx: Ctx } = { ctx: null as unknown as Ctx };
jest.mock("@/providers", () => ({
  useDb: () => ({ db: mockWorld.ctx.db, userId: mockWorld.ctx.userId }),
  useDbQuery: (read: (db: Db) => unknown) => read(mockWorld.ctx.db),
  useAction: () => (run: (ctx: Ctx) => unknown) => run(mockWorld.ctx),
  useSession: () => mockSession,
  useSyncRequest: () => mockRequestSync,
}));

function world(isAdmin = false) {
  const w = setupWorld({ isAdmin });
  mockWorld.ctx = w.ctx;
  seedExercise(w.db, "e1", "Wyciskanie");
  seedExercise(w.db, "e2", "Martwy ciąg");
  seedExercise(w.db, "mine", "Moje własne", "u1");
  mockRouter.back.mockClear();
  mockRouter.push.mockClear();
  clearDraft();
  return w;
}
const alertSpy = () => jest.spyOn(Alert, "alert").mockImplementation(() => undefined);

/** Five more plans: search and sorting show from six (ADR 081). */
const fill = (ctx: Ctx) => ["Z1x", "Z2x", "Z3x", "Z4x", "Z5x"].map((name) => createPlan(ctx, { name, exerciseIds: ["e1"], isPublic: false }));
const press = async (id: string) => fireEvent.press(screen.getByTestId(id));
/** The shown plans, top to bottom. */
const shownPlans = () => screen.queryAllByTestId(/^program-(?!toggle-|edit-)/).map((n) => n.props.testID.slice("program-".length));

describe("PlansScreen", () => {
  it("shows the empty state of each tab", async () => {
    world();
    await renderThemed(<PlansScreen />);
    // Nothing at all: opens on Moje, with the ways to a plan (ADR 141); the survey waits for the ready plans.
    expect(screen.queryByTestId("first-plan-match")).toBeNull();
    expect(screen.getByTestId("first-plan-own")).toBeOnTheScreen();
    expect(screen.getByTestId("plans-tab-builtin")).toHaveTextContent("Gotowe · 0"); // Polish label, not "Built-in"
    await fireEvent.press(screen.getByTestId("first-plan-ready"));
    expect(screen.getByText("Brak wbudowanych planów")).toBeOnTheScreen();
    expect(screen.queryByTestId("plans-tab-community")).toBeNull(); // community plans removed (#403)
  });

  it("favorites an own plan, searches and deletes it from the '⋯' menu with undo", async () => {
    const { ctx } = world();
    const plan = createPlan(ctx, { name: "Push dzień", exerciseIds: ["e1", "e2"], isPublic: false });
    fill(ctx);
    await renderThemed(<PlansScreen />);
    expect(screen.getByTestId(`plan-meta-${plan.id}`)).toHaveTextContent("2 ćwiczenia · jeszcze bez treningu"); // opens on Moje
    await press(`plan-more-${plan.id}`);
    await press(`plan-favorite-${plan.id}`);
    expect(getPlan(ctx.db, plan.id)?.isFavorite).toBe(true);
    expect(outboxOps(ctx.db).at(-1)).toMatchObject({ type: "plan.favorite" });
    await fireEvent.changeText(screen.getByTestId("plans-search"), "zzz");
    expect(shownPlans()).toEqual([]);
    expect(screen.getByText("Nic nie pasuje")).toBeOnTheScreen();
    await press("plans-search-clear");
    expect(screen.getByTestId(`plan-${plan.id}`)).toBeOnTheScreen();

    // No question: the card goes at once, "Cofnij" brings it back, leaving the screen writes the delete (ADR 023).
    await fireEvent.press(screen.getByTestId(`plan-more-${plan.id}`));
    await fireEvent.press(screen.getByTestId(`plan-delete-${plan.id}`));
    expect(screen.queryByTestId(`plan-${plan.id}`)).toBeNull();
    expect(listAllPlans(ctx.db)).toHaveLength(6);
    await fireEvent.press(screen.getByTestId("undo-toast-undo"));
    expect(screen.getByTestId(`plan-${plan.id}`)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId(`plan-more-${plan.id}`));
    await fireEvent.press(screen.getByTestId(`plan-delete-${plan.id}`));
    await screen.unmount();
    expect(listAllPlans(ctx.db)).toHaveLength(5);
  });

  it("a built-in plan is a template: no menu, 'Dodaj do moich planów' names the copy, which lands in 'Moje' (#402)", async () => {
    const { ctx } = world();
    const w = { id: "builtin-1" };
    const at = "2026-01-01T00:00:00.000Z";
    ctx.db.insert(plans).values({ id: w.id, name: "Wbudowany", shortName: null, creatorUserId: null, isPublic: true, isFavorite: false, audience: "FEMALE", createdAt: at, updatedAt: at }).run();
    ctx.db.insert(planItems).values({ id: "pi-1", planId: w.id, exerciseId: "e1", orderInPlan: 0 }).run();
    createPlan(ctx, { name: "Wbudowany", exerciseIds: ["e1"], isPublic: false });
    await renderThemed(<PlansScreen />);
    await fireEvent.press(screen.getByTestId("plans-tab-builtin"));
    expect(screen.getByTestId(`plan-meta-${w.id}`)).toHaveTextContent("1 ćwiczenie · Kobieta");
    expect(screen.queryByTestId(`plan-more-${w.id}`)).toBeNull();
    expect(screen.queryByTestId(`plan-start-${w.id}`)).toBeNull();
    await fireEvent.press(screen.getByTestId(`plan-copy-${w.id}`));
    expect(screen.getByTestId("plan-copy-name").props.value).toBe("Wbudowany (kopia)");
    await fireEvent.changeText(screen.getByTestId("plan-copy-name"), "Wbudowany");
    await fireEvent.press(screen.getByTestId("plan-copy-submit"));
    expect(screen.getByText("Masz już plan o tej nazwie")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("plan-copy-name"), "  Mój plan  ");
    await fireEvent.press(screen.getByTestId("plan-copy-submit"));
    const mine = listAllPlans(ctx.db).find((p) => p.name === "Mój plan");
    expect(mine).toMatchObject({ creatorUserId: ctx.userId, isPublic: false });
    expect(mine!.items.map((i) => i.exerciseId)).toEqual(["e1"]);
    expect(getProfile(ctx.db)?.activePlanKey).toBe(mine!.id);
    expect(screen.getByTestId("plan-start-today")).toBeOnTheScreen(); // "Moje" tab, the copy open as the active plan
  });

  it("one card per plan: for whom and how many days are switched in it, the shown variant is copied (ADR 113, 117)", async () => {
    const { ctx } = world();
    const at = "2026-01-01T00:00:00.000Z";
    for (const [programName, n] of [["FBW Kobieta", 3], ["FBW Kobieta 2 dni", 2], ["FBW Mężczyzna", 3], ["FBW Mężczyzna 2 dni", 2]] as const)
      for (let i = 0; i < n; i++)
        ctx.db.insert(plans).values({ id: `${programName}-${i}`, name: `${programName} - Dzień ${i + 1}`, shortName: null, creatorUserId: null, isPublic: true, isFavorite: false, audience: programName.includes("Kobieta") ? "FEMALE" : "MALE", programId: programName, programName, dayName: `Dzień ${i + 1}`, dayOrder: i, createdAt: at, updatedAt: at }).run();
    await renderThemed(<PlansScreen />);
    expect(screen.getByText("Gotowe · 1")).toBeOnTheScreen();
    expect(screen.getByTestId("plan-meta-FBW Kobieta")).toHaveTextContent("Kilka wariantów · Kobieta i mężczyzna");
    expect(screen.getByTestId("plan-variant-FBW Kobieta")).toBeSelected();
    await fireEvent.press(screen.getByTestId("plan-variant-FBW Kobieta 2 dni"));
    expect(screen.queryByText("Dzień 3")).toBeNull();
    await fireEvent.press(screen.getByTestId("plan-who-Mężczyzna")); // keeps the two days
    expect(screen.getByTestId("plan-variant-FBW Mężczyzna 2 dni")).toBeSelected();
    await fireEvent.press(screen.getByTestId("plan-copy-FBW Mężczyzna 2 dni"));
    expect(screen.getByTestId("plan-copy-name").props.value).toBe("FBW 2 dni");
  });

  it("an admin can edit and delete a built-in plan", async () => {
    const { ctx } = world(true);
    const p = createPlan(ctx, { name: "Globalny", exerciseIds: ["e1"], isPublic: true, isGlobal: true });
    await renderThemed(<PlansScreen />);
    await fireEvent.press(screen.getByTestId("plans-tab-builtin"));
    await fireEvent.press(screen.getByTestId(`plan-more-${p.id}`));
    expect(screen.getByTestId(`plan-edit-${p.id}`)).toBeOnTheScreen();
    expect(screen.getByTestId(`plan-delete-${p.id}`)).toBeOnTheScreen();
  });

  it("'Rozpocznij trening' creates a draft with the plan id and name and opens it", async () => {
    const { ctx } = world();
    mockRouter.push.mockClear();
    const plan = createPlan(ctx, { name: "Push dzień", shortName: "Push", exerciseIds: ["e1"], isPublic: false });
    await renderThemed(<PlansScreen />);
    await fireEvent.press(screen.getByTestId("plans-tab-mine"));
    await fireEvent.press(screen.getByTestId(`plan-start-${plan.id}`));
    const active = getActiveWorkout(ctx.db)!;
    expect(active).toMatchObject({ status: "DRAFT", workoutPlanId: plan.id, workoutName: "Push dzień", gymName: null });
    expect(mockRouter.navigate).toHaveBeenCalledWith({ pathname: "/workout/[id]", params: { id: active.id } });
    // A second quick tap opens the same workout.
    await fireEvent.press(screen.getByTestId(`plan-start-${plan.id}`));
    expect(ctx.db.select().from(workouts).all()).toHaveLength(1);
    expect(outboxOps(ctx.db).map((o) => o.type)).toContain("workout.create");
  });

  it("starting another plan while a workout runs asks: back to it, or finish it and start the other (ADR 185)", async () => {
    const { ctx } = world();
    const own = createPlan(ctx, { name: "Mój", exerciseIds: ["e1"], isPublic: false });
    const running = createWorkout(ctx, {});
    mockRouter.push.mockClear();
    const navigate = jest.fn();
    (mockRouter as Record<string, unknown>).navigate = navigate;
    await renderThemed(<PlansScreen />);
    await fireEvent.press(screen.getByTestId(`plan-start-${own.id}`));
    expect(navigate).not.toHaveBeenCalled();
    expect(screen.getByText("Nie ma w nim jeszcze żadnej serii, więc po zakończeniu zniknie.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("running-back"));
    expect(navigate).toHaveBeenCalledWith({ pathname: "/workout/[id]", params: { id: running.id } });
    expect(ctx.db.select().from(workouts).all()).toHaveLength(1);
    // Without a set the running one is deleted, not saved.
    await fireEvent.press(screen.getByTestId(`plan-start-${own.id}`));
    await fireEvent.press(screen.getByTestId("running-switch"));
    expect(getActiveWorkout(ctx.db)).toMatchObject({ workoutPlanId: own.id });
    expect(ctx.db.select().from(workouts).all().filter((w) => w.status === "COMPLETED")).toHaveLength(0);
    // The same plan again: simply opened.
    navigate.mockClear();
    await fireEvent.press(screen.getByTestId(`plan-start-${own.id}`));
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("running-switch")).toBeNull();
  });

  it("search and sorting show from six plans; one plan beside the active one is open at a time", async () => {
    const { ctx } = world();
    const [z1, z2, z3, z4, z5] = fill(ctx).map((p) => p.id) as [string, string, string, string, string];
    await renderThemed(<PlansScreen />);
    expect(screen.queryByTestId("plans-search")).toBeNull();
    expect(screen.queryByTestId("plans-sort")).toBeNull();
    await screen.unmount();
    const alfa = createPlan(ctx, { name: "Alfa", exerciseIds: ["e1", "e2"], isPublic: false });
    setActivePlan(ctx, z3);
    await renderThemed(<PlansScreen />);
    expect(shownPlans()).toEqual([z3, alfa.id, z1, z2, z4, z5]);
    await press("plans-sort");
    await press("plans-sort-za");
    expect(shownPlans()).toEqual([z3, z5, z4, z2, z1, alfa.id]);
    expect(screen.queryByTestId(`program-toggle-${z3}`)).toBeNull(); // the active plan does not close
    await press(`program-toggle-${z5}`);
    await press(`program-toggle-${alfa.id}`);
    expect(screen.queryByTestId(`plan-${z5}`)).toBeNull();
    expect(screen.getByTestId("plan-start-today")).toHaveTextContent("Rozpocznij trening");
    await press(`plan-toggle-${alfa.id}`);
    expect(screen.getByText("Martwy ciąg")).toBeOnTheScreen();
    await press(`program-toggle-${alfa.id}`);
    expect(screen.queryByTestId(`plan-${alfa.id}`)).toBeNull();
  });

  it("marks a superset pair with A1/A2 in the preview (#341)", async () => {
    const { ctx } = world();
    const plan = createPlan(ctx, { name: "Alfa", exerciseIds: ["e1", "e2", "mine"], supersetGroups: { e2: "g", mine: "g" }, isPublic: false });
    await renderThemed(<PlansScreen />);
    await press(`plan-toggle-${plan.id}`);
    expect(screen.queryByTestId(`plan-item-superset-${plan.items[0]!.id}`)).toBeNull();
    expect(screen.getByTestId(`plan-item-superset-${plan.items[1]!.id}`)).toHaveTextContent("A1");
    expect(screen.getByTestId(`plan-item-superset-${plan.items[2]!.id}`)).toHaveTextContent("A2");
  });

  it("lists an exercise's known alternatives under it (#295)", async () => {
    const { ctx } = world();
    const plan = createPlan(ctx, { name: "Alfa", exerciseIds: ["e1"], alternatives: { e1: ["e2", "mine"] }, isPublic: false });
    ctx.db.update(planItems).set({ alternativeExerciseIds: ["e2", "gone", "mine"] }).run(); // a deleted exercise is skipped
    await renderThemed(<PlansScreen />);
    await fireEvent.press(screen.getByTestId("plans-tab-mine"));
    await press(`plan-toggle-${plan.id}`);
    expect(screen.getByTestId(`plan-item-alts-${plan.items[0]!.id}`)).toHaveTextContent("Zamiennie: Martwy ciąg, Moje własne");
  });
});

describe("PlansScreen layout (#123)", () => {
  it("has '+ Nowy plan' in the header, no star banner, and two tabs with counts on Moje and Gotowe", async () => {
    const { ctx } = world();
    createPlan(ctx, { name: "Push dzień", exerciseIds: ["e1"], isPublic: false });
    await renderThemed(<PlansScreen />);
    expect(screen.getByTestId("plan-create")).toHaveTextContent("+ Nowy plan");
    expect(screen.queryByText("Stwórz nowy plan")).toBeNull();
    expect(screen.queryByText(/Zaznacz gwiazdkę/)).toBeNull();
    expect(screen.queryByTestId("plans-tab-favorites")).toBeNull();
    expect(screen.getByTestId("plans-tab-mine")).toHaveTextContent("Moje · 1");
    expect(screen.getByTestId("plans-tab-builtin")).toHaveTextContent("Gotowe · 0");
    expect(screen.queryByTestId("plans-tab-community")).toBeNull();
    await fireEvent.press(screen.getByTestId("plan-create"));
    expect(screen.getByText("Nowy plan")).toBeOnTheScreen(); // a modal now, not the form (ADR 070)
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it("opens on the first non-empty tab", async () => {
    const { ctx } = world();
    const at = "2026-01-01T00:00:00.000Z";
    ctx.db.insert(plans).values({ id: "builtin-1", name: "Wbudowany", shortName: null, creatorUserId: null, isPublic: true, isFavorite: false, createdAt: at, updatedAt: at }).run();
    await renderThemed(<PlansScreen />);
    expect(screen.getByTestId("plan-builtin-1")).toBeOnTheScreen();
  });

  it("orders 'Moje': the active plan, favourites, the rest; no section labels (ADR 081)", async () => {
    const { ctx } = world();
    const [alfa, beta, gama] = ["Alfa", "Beta", "Gama"].map((name) => createPlan(ctx, { name, exerciseIds: ["e1"], isPublic: false }).id) as [string, string, string];
    setPlanFavorite(ctx, beta, true);
    setActivePlan(ctx, gama);
    await renderThemed(<PlansScreen />);
    expect(shownPlans()).toEqual([gama, beta, alfa]);
    expect(screen.getByTestId(`plan-starred-${beta}`)).toBeOnTheScreen();
    expect(screen.queryByTestId(`plan-starred-${alfa}`)).toBeNull();
    expect(screen.queryByText("Ulubione")).toBeNull();
  });

  it("offers edit in the '⋯' menu of an own plan", async () => {
    const { ctx } = world();
    const plan = createPlan(ctx, { name: "Alfa", exerciseIds: ["e1"], isPublic: false });
    await renderThemed(<PlansScreen />);
    expect(screen.queryByTestId(`plan-edit-${plan.id}`)).toBeNull();
    await fireEvent.press(screen.getByTestId(`plan-more-${plan.id}`));
    await fireEvent.press(screen.getByTestId(`plan-edit-${plan.id}`));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/plan-form", params: { id: plan.id } });
  });
});

describe("plans with days (ADR 065)", () => {
  const G = "cccccccc-0000-4000-8000-000000000001";
  it("one card per plan with days, days in order; each day starts its own workout; 'Edytuj' opens 'Edytuj plan'", async () => {
    const { ctx } = world();
    const b = createPlan(ctx, { name: "Split - Dół", exerciseIds: ["e1"], isPublic: false, programId: G, programName: "Split", dayName: "Dół", dayOrder: 1 });
    const a = createPlan(ctx, { name: "Split - Góra", exerciseIds: ["e2"], isPublic: false, programId: G, programName: "Split", dayName: "Góra", dayOrder: 0 });
    createPlan(ctx, { name: "Push", exerciseIds: ["e1"], isPublic: false });
    await renderThemed(<PlansScreen />);
    expect(screen.getByTestId("plans-tab-mine")).toHaveTextContent("Moje · 2");
    expect(screen.queryByTestId(`plan-start-${b.id}`)).toBeNull(); // no active plan: the first one ("Push") is open
    await press(`program-toggle-${G}`);
    expect(screen.getByTestId(`program-${G}`)).toHaveTextContent(/Split.*2 dni.*Góra.*Dół/);
    await fireEvent.press(screen.getByTestId(`plan-start-${b.id}`));
    expect(mockRouter.navigate).toHaveBeenLastCalledWith(expect.objectContaining({ pathname: "/workout/[id]" }));
    expect(screen.getByTestId(`plan-start-${a.id}`)).toBeOnTheScreen();
    expect(screen.getByTestId(`plan-${a.id}`)).toHaveTextContent(/Góra.*1 ćwiczenie/);
    // The card only starts days (ADR 068): no "⋯", "+ Dzień" or "Kolejność dni" on it.
    for (const d of [a, b]) expect(screen.queryByTestId(`plan-more-${d.id}`)).toBeNull();
    expect(screen.queryByTestId(`program-add-day-${G}`)).toBeNull();
    expect(screen.queryByTestId(`program-reorder-${G}`)).toBeNull();
    await press(`plan-more-${G}`);
    expect(screen.queryByText("Usuń plan")).toBeNull(); // deleted on "Edytuj plan"
    await press(`program-edit-${G}`);
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: "/program-edit", params: { programId: G } });
  });

  it("'Dodaj do moich planów' on a built-in plan with days copies every day into one new plan", async () => {
    const { ctx } = world();
    const at = "2026-01-01T00:00:00.000Z";
    for (const [id, day, order] of [["fb", "Trening B", 1], ["fa", "Trening A", 0]] as const) {
      ctx.db.insert(plans).values({ id, name: `FBW - ${day}`, shortName: null, creatorUserId: null, isPublic: true, isFavorite: false, programId: "fbw", programName: "FBW", dayName: day, dayOrder: order, createdAt: at, updatedAt: at }).run();
      ctx.db.insert(planItems).values({ id: `pi-${id}`, planId: id, exerciseId: "e1", orderInPlan: 0 }).run();
    }
    await renderThemed(<PlansScreen />);
    expect(screen.queryByTestId("plan-copy-fa")).toBeNull(); // the plan copies, not a day
    expect(screen.queryByTestId(/^plan-more-/)).toBeNull(); // built-in plans are not edited
    expect(screen.getByTestId("plan-toggle-fa")).toBeOnTheScreen(); // a built-in day shows its exercises
    await fireEvent.press(screen.getByTestId("plan-copy-fbw"));
    expect(screen.getByTestId("plan-copy-name").props.value).toBe("FBW");
    await fireEvent.changeText(screen.getByTestId("plan-copy-name"), "Mój FBW");
    await fireEvent.press(screen.getByTestId("plan-copy-submit"));
    const mine = listAllPlans(ctx.db).filter((p) => p.creatorUserId === ctx.userId);
    expect(mine.map((p) => [p.name, p.dayName, p.dayOrder]).sort()).toEqual([["Mój FBW - Trening A", "Trening A", 0], ["Mój FBW - Trening B", "Trening B", 1]]);
    expect(new Set(mine.map((p) => p.programId)).size).toBe(1);
    expect(screen.getByTestId(`program-${mine[0]!.programId}`)).toBeOnTheScreen(); // "Moje"
    expect(getProfile(ctx.db)?.activePlanKey).toBe(mine[0]!.programId); // the first plan becomes the active one

    await fireEvent.press(screen.getByTestId("plans-tab-builtin"));
    await fireEvent.press(screen.getByTestId("plan-copy-fbw"));
    await fireEvent.press(screen.getByTestId("plan-copy-submit"));
    expect(listAllPlans(ctx.db).filter((p) => p.creatorUserId === ctx.userId)).toHaveLength(4);
    expect(getProfile(ctx.db)?.activePlanKey).toBe(mine[0]!.programId); // an active plan stays active
  });

  it("the form has no plan-name field: a new day of a plan saves its plan, day name and the next order", async () => {
    const { ctx, db } = world();
    createPlan(ctx, { name: "Split - Góra", exerciseIds: ["e1"], isPublic: false, programId: G, programName: "Split", dayName: "Góra", dayOrder: 0 });
    createPlan(ctx, { name: "Split - Ręce", exerciseIds: ["e1"], isPublic: false, programId: G, programName: "Split", dayName: "Ręce", dayOrder: 3 });
    await renderThemed(<PlanFormScreen newDayOf={{ programId: G, programName: "Split" }} />);
    expect(screen.queryByTestId("plan-program")).toBeNull();
    expect(screen.queryByText("Plan z dniami")).toBeNull();
    expect(screen.getByText("Nazwa dnia")).toBeOnTheScreen();
    await act(async () => appendToDraft("new", { id: "e2", name: "Martwy ciąg", muscleGroups: [] }));
    await fireEvent.press(screen.getByTestId("plan-submit"));
    expect(screen.getByText("Podaj nazwę dnia")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("plan-name"), "Góra");
    await fireEvent.press(screen.getByTestId("plan-submit"));
    expect(screen.getByText("Dwa dni mają tę samą nazwę")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("plan-name"), " Dół ");
    expect(screen.getByText("Na liście: Split → Dół")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("plan-submit"));
    expect(listAllPlans(db).find((p) => p.dayName === "Dół")).toMatchObject({ name: "Split - Dół", programId: G, programName: "Split", dayOrder: 4 });
    const op = outboxOps(db).at(-1)!;
    expect(op).toMatchObject({ type: "plan.create", name: "Split - Dół", programId: G, programName: "Split", dayName: "Dół", dayOrder: 4 });
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it("the first day of a new plan gets order 0", async () => {
    const { db } = world();
    await renderThemed(<PlanFormScreen newDayOf={{ programId: G, programName: "Nowy" }} />);
    await fireEvent.changeText(screen.getByTestId("plan-name"), "A");
    await act(async () => appendToDraft("new", { id: "e1", name: "Wyciskanie", muscleGroups: [] }));
    await fireEvent.press(screen.getByTestId("plan-submit"));
    expect(listAllPlans(db)).toEqual([expect.objectContaining({ name: "Nowy - A", programId: G, programName: "Nowy", dayName: "A", dayOrder: 0 })]);
  });

  it("editing a day renames the day and its row, keeping its plan and order", async () => {
    const { ctx, db } = world();
    const d = createPlan(ctx, { name: "Split - Góra", exerciseIds: ["e1"], isPublic: false, programId: G, programName: "Split", dayName: "Góra", dayOrder: 2 });
    await renderThemed(<PlanFormScreen editId={d.id} />);
    expect(screen.queryByTestId("plan-program")).toBeNull();
    expect(screen.getByTestId("plan-name").props.value).toBe("Góra");
    await fireEvent.changeText(screen.getByTestId("plan-name"), "Klatka");
    await fireEvent.press(screen.getByTestId("plan-submit"));
    expect(getPlan(db, d.id)).toMatchObject({ name: "Split - Klatka", dayName: "Klatka", programId: G, programName: "Split", dayOrder: 2 });
    const op = outboxOps(db).at(-1)!;
    expect(op).toMatchObject({ type: "plan.update", name: "Split - Klatka", dayName: "Klatka" });
    expect(op).not.toHaveProperty("programId");
  });
});

describe("whole plans: favourite, active, day order (ADR 067)", () => {
  const G = "cccccccc-0000-4000-8000-000000000002";
  const split = (ctx: Ctx) => {
    const a = createPlan(ctx, { name: "Split - Góra", exerciseIds: ["e1"], isPublic: false, programId: G, programName: "Split", dayName: "Góra", dayOrder: 0 });
    const b = createPlan(ctx, { name: "Split - Dół", exerciseIds: ["e2"], isPublic: false, programId: G, programName: "Split", dayName: "Dół", dayOrder: 1 });
    const c = createPlan(ctx, { name: "Split - Ręce", exerciseIds: ["e1"], isPublic: false, programId: G, programName: "Split", dayName: "Ręce", dayOrder: 2 });
    return [a, b, c] as const;
  };

  it("one 'Dodaj do ulubionych' per plan with days, none on its days; it favourites every day", async () => {
    const { ctx } = world();
    const days = split(ctx);
    await renderThemed(<PlansScreen />);
    await press(`plan-more-${G}`);
    for (const d of days) expect(screen.queryByTestId(`plan-favorite-${d.id}`)).toBeNull();
    await press(`plan-favorite-${G}`);
    expect(days.map((d) => getPlan(ctx.db, d.id)?.isFavorite)).toEqual([true, true, true]);
    expect(outboxOps(ctx.db).filter((o) => o.type === "plan.favorite")).toHaveLength(3);
  });

  it("the star of a plan with one favourite day unfavourites just that day; the plan is one unit on the list", async () => {
    const { ctx } = world();
    const [a] = split(ctx);
    createPlan(ctx, { name: "Alfa", exerciseIds: ["e1"], isPublic: false });
    setPlanFavorite(ctx, a.id, true);
    await renderThemed(<PlansScreen />);
    expect(shownPlans()[0]).toBe(G);
    await press(`plan-more-${G}`);
    await press(`plan-favorite-${G}`);
    expect(listAllPlans(ctx.db).filter((p) => p.isFavorite)).toEqual([]);
    expect(outboxOps(ctx.db).map((o) => String(o.type)).filter((t) => t.includes("favorite"))).toEqual(["plan.favorite", "plan.unfavorite"]);
  });

  it("'Ustaw jako aktywny' in 'Moje' stores the plan's key and queues profile.setActivePlan", async () => {
    const { ctx } = world();
    split(ctx);
    const lone = createPlan(ctx, { name: "Push", exerciseIds: ["e1"], isPublic: false });
    await renderThemed(<PlansScreen />);
    expect(screen.getByTestId(`plan-active-${lone.id}`)).toHaveTextContent("Ustaw jako aktywny");
    await press(`program-toggle-${G}`);
    await press(`plan-active-${G}`);
    expect(getProfile(ctx.db)?.activePlanKey).toBe(G);
    expect(outboxOps(ctx.db).at(-1)).toMatchObject({ type: "profile.setActivePlan", planKey: G });
  });

  it("the active plan is labelled 'Aktywny' and '⋯' turns it off; built-in plans have no button", async () => {
    const { ctx } = world();
    split(ctx);
    setActivePlan(ctx, G);
    await renderThemed(<PlansScreen />);
    expect(screen.getByTestId(`plan-active-label-${G}`)).toHaveTextContent("Aktywny");
    expect(screen.queryByTestId(`plan-active-${G}`)).toBeNull();
    await press(`plan-more-${G}`);
    await press(`plan-deactivate-${G}`);
    expect(getProfile(ctx.db)?.activePlanKey).toBeNull();
    await fireEvent.press(screen.getByTestId("plans-tab-builtin"));
    expect(screen.queryByTestId(/^plan-active-/)).toBeNull();
  });

  it("'Edytuj plan': dragging a day saves the new order as dayOrder-only plan.update ops, without a new version", async () => {
    const { ctx } = world();
    const [a, b, c] = split(ctx);
    await renderThemed(<ProgramEditScreen programId={G} />);
    const before = outboxOps(ctx.db).length;
    await fireEvent(screen.getByTestId(`program-day-handle-${c.id}`), "accessibilityAction", { nativeEvent: { actionName: "decrement" } });
    expect([a, b, c].map((d) => getPlan(ctx.db, d.id)?.dayOrder)).toEqual([0, 2, 1]);
    expect([a, b, c].map((d) => getPlan(ctx.db, d.id)?.currentVersion)).toEqual([1, 1, 1]);
    const ops = outboxOps(ctx.db).slice(before);
    expect(ops.map((o) => ({ ...o, opId: undefined, at: undefined }))).toEqual([
      { type: "plan.update", id: c.id, dayOrder: 1, opId: undefined, at: undefined },
      { type: "plan.update", id: b.id, dayOrder: 2, opId: undefined, at: undefined },
    ]);
    for (const op of ops) expect(operationSchema.safeParse(op).error).toBeUndefined();
  });
});

describe("'Edytuj plan' (ADR 068)", () => {
  const G = "cccccccc-0000-4000-8000-000000000003";
  const split = (ctx: Ctx) => [
    createPlan(ctx, { name: "Split - Góra", exerciseIds: ["e1"], isPublic: false, programId: G, programName: "Split", dayName: "Góra", dayOrder: 0 }),
    createPlan(ctx, { name: "Split - Dół", exerciseIds: ["e2", "e1"], isPublic: false, programId: G, programName: "Split", dayName: "Dół", dayOrder: 1 }),
  ] as const;

  it("lists the days in order with their exercise count", async () => {
    const { ctx } = world();
    const [a, b] = split(ctx);
    await renderThemed(<ProgramEditScreen programId={G} />);
    expect(screen.getByTestId("program-name").props.value).toBe("Split");
    expect(screen.getByTestId(`program-day-row-${a.id}`)).toHaveTextContent(/Góra.*1 ćwiczenie/);
    expect(screen.getByTestId(`program-day-row-${b.id}`)).toHaveTextContent(/Dół.*2 ćwiczenia/);
    const order = screen.getAllByText(/^(Góra|Dół)$/).map((n) => n.props.children);
    expect(order).toEqual(["Góra", "Dół"]);
  });

  it("'Zapisz zmiany' renames every day and queues plan.update ops, without a new version", async () => {
    const { ctx } = world();
    const [a, b] = split(ctx);
    const before = outboxOps(ctx.db).length;
    await renderThemed(<ProgramEditScreen programId={G} />);
    await fireEvent.changeText(screen.getByTestId("program-name"), " Nowy split ");
    await fireEvent.press(screen.getByTestId("program-name-save"));
    expect([a, b].map((d) => getPlan(ctx.db, d.id))).toEqual([
      expect.objectContaining({ name: "Nowy split - Góra", programName: "Nowy split", dayName: "Góra", currentVersion: 1 }),
      expect.objectContaining({ name: "Nowy split - Dół", programName: "Nowy split", dayName: "Dół", currentVersion: 1 }),
    ]);
    const ops = outboxOps(ctx.db).slice(before);
    expect(ops.map((o) => [o.type, o.id, o.name, o.programName])).toEqual([
      ["plan.update", a.id, "Nowy split - Góra", "Nowy split"],
      ["plan.update", b.id, "Nowy split - Dół", "Nowy split"],
    ]);
    for (const op of ops) expect(operationSchema.safeParse(op).error).toBeUndefined();
    hideToast(); // "Zapisano nazwę planu": no timer left behind
  });

  it("shows why the name cannot be used and writes nothing", async () => {
    const { ctx } = world();
    split(ctx);
    createPlan(ctx, { name: "Push - Góra", exerciseIds: ["e1"], isPublic: false });
    const before = outboxOps(ctx.db).length;
    await renderThemed(<ProgramEditScreen programId={G} />);
    await fireEvent.changeText(screen.getByTestId("program-name"), "Push");
    await fireEvent.press(screen.getByTestId("program-name-save"));
    expect(screen.getByText("Masz już plan o tej nazwie")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("program-name"), "Pu");
    await fireEvent.press(screen.getByTestId("program-name-save"));
    expect(screen.getByText("Nazwa planu musi mieć co najmniej 3 znaki")).toBeOnTheScreen();
    expect(outboxOps(ctx.db)).toHaveLength(before);
    await fireEvent.changeText(screen.getByTestId("program-name"), "Split");
    expect(screen.getByTestId("program-name-save")).toBeDisabled(); // back to the saved name
    hideToast();
  });

  it("a day's 'Edytuj' opens the form for that day; '+ Dodaj dzień' opens it for a new day of the plan", async () => {
    const { ctx } = world();
    const [, b] = split(ctx);
    await renderThemed(<ProgramEditScreen programId={G} />);
    await fireEvent.press(screen.getByTestId(`program-day-edit-${b.id}`));
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: "/plan-form", params: { id: b.id } });
    await fireEvent.press(screen.getByTestId("program-add-day"));
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: "/plan-form", params: { programId: G, programName: "Split" } });
  });

  it("'Usuń dzień' hides the day with undo and deletes it when the toast goes", async () => {
    jest.useFakeTimers();
    try {
      const { ctx } = world();
      const [a, b] = split(ctx);
      await renderThemed(<ProgramEditScreen programId={G} />);
      await fireEvent.press(screen.getByTestId(`program-day-delete-${a.id}`));
      expect(screen.queryByTestId(`program-day-row-${a.id}`)).toBeNull();
      await fireEvent.press(screen.getByTestId("undo-toast-undo"));
      expect(screen.getByTestId(`program-day-row-${a.id}`)).toBeOnTheScreen();
      await fireEvent.press(screen.getByTestId(`program-day-delete-${a.id}`));
      await act(async () => jest.advanceTimersByTime(5000));
      expect(listAllPlans(ctx.db).map((p) => p.id)).toEqual([b.id]);
      expect(mockRouter.back).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it("'Usuń plan' asks, deletes every day and goes back", async () => {
    const { ctx } = world();
    split(ctx);
    createPlan(ctx, { name: "Push", exerciseIds: ["e1"], isPublic: false });
    await renderThemed(<ProgramEditScreen programId={G} />);
    await fireEvent.press(screen.getByTestId("program-delete"));
    expect(screen.getByText("Usunąć plan „Split” ze wszystkimi dniami?")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("confirm-yes"));
    expect(listAllPlans(ctx.db).map((p) => p.name)).toEqual(["Push"]);
    expect(outboxOps(ctx.db).filter((o) => o.type === "plan.delete")).toHaveLength(2);
    expect(mockRouter.back).toHaveBeenCalled();
  });
});

describe("a plan changed while it is edited (ADR 182)", () => {
  /** The form open on a plan, "Wspięcia"-like edit done here, and another change that came with a sync. */
  const edited = async () => {
    const { ctx, db } = world();
    const p = createPlan(ctx, { name: "Plan A", exerciseIds: ["e1"], isPublic: false });
    await renderThemed(<PlanFormScreen editId={p.id} />);
    expect(mockRequestSync).toHaveBeenCalledWith("manual");
    await fireEvent.changeText(screen.getByTestId("plan-name"), "Moja nazwa");
    updatePlan(ctx, p.id, { exerciseIds: ["e1", "e2"] });
    mockRouter.back.mockClear();
    await fireEvent.press(screen.getByTestId("plan-submit"));
    expect(screen.getByText("Którą wersję zostawić?")).toBeOnTheScreen();
    expect(getPlan(db, p.id)!.name).toBe("Plan A");
    expect(mockRouter.back).not.toHaveBeenCalled();
    return { db, id: p.id };
  };

  it("'Weź nową' shows the plan as it is now and saves nothing", async () => {
    const { db, id } = await edited();
    await fireEvent.press(screen.getByTestId("plan-changed-load"));
    expect(screen.getByTestId("plan-name").props.value).toBe("Plan A");
    expect(screen.getByTestId("plan-count")).toHaveTextContent("(2/50)");
    expect(screen.getByTestId("plan-submit")).toBeDisabled();
    expect(getPlan(db, id)!.items).toHaveLength(2);
  });

  it("'Zapisz moją' saves what is in the form", async () => {
    const { db, id } = await edited();
    await fireEvent.press(screen.getByTestId("plan-changed-mine"));
    expect(getPlan(db, id)).toMatchObject({ name: "Moja nazwa", items: [{ exerciseId: "e1" }] });
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it("another place among the days does not ask", async () => {
    const { ctx, db } = world();
    const p = createPlan(ctx, { name: "Plan A", exerciseIds: ["e1"], isPublic: false });
    await renderThemed(<PlanFormScreen editId={p.id} />);
    await fireEvent.changeText(screen.getByTestId("plan-name"), "Moja nazwa");
    updatePlan(ctx, p.id, { dayOrder: 3 });
    await fireEvent.press(screen.getByTestId("plan-submit"));
    expect(getPlan(db, p.id)).toMatchObject({ name: "Moja nazwa", dayOrder: 3 });
  });
});

describe("PlanFormScreen", () => {
  it("validates in the PWA order and shows the error", async () => {
    const { db } = world();
    await renderThemed(<PlanFormScreen />);
    expect(screen.getByTestId("plan-submit")).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId("plan-name"), "Pl");
    await fireEvent.press(screen.getByTestId("plan-submit"));
    expect(screen.getByText("Nazwa planu musi mieć co najmniej 3 znaki")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("plan-name"), "Plan A");
    await fireEvent.press(screen.getByTestId("plan-submit"));
    expect(screen.getByText("Dodaj co najmniej 1 ćwiczenie")).toBeOnTheScreen();
    expect(listAllPlans(db)).toHaveLength(0);
  });

  it("creates a plan from the draft with trimmed names, in the dragged order", async () => {
    const { db } = world();
    await renderThemed(<PlanFormScreen />);
    await fireEvent.changeText(screen.getByTestId("plan-name"), "  Plan A ");
    await act(async () => appendToDraft("new", { id: "e1", name: "Wyciskanie", muscleGroups: ["CHEST"] }));
    await act(async () => appendToDraft("new", { id: "e2", name: "Martwy ciąg", muscleGroups: ["BACK"] }));
    await act(async () => appendToDraft("new", { id: "e1", name: "Wyciskanie", muscleGroups: ["CHEST"] })); // duplicate ignored
    expect(screen.getByTestId("plan-count")).toHaveTextContent("(2/50)");
    await fireEvent(screen.getByTestId("plan-row-handle-e2"), "accessibilityAction", { nativeEvent: { actionName: "decrement" } });
    await fireEvent.press(screen.getByTestId("plan-submit"));
    const [plan] = listAllPlans(db);
    expect(plan).toMatchObject({ name: "Plan A", shortName: null, isPublic: false });
    expect(plan!.items.map((i) => i.exerciseId)).toEqual(["e2", "e1"]);
    expect(outboxOps(db)[0]).toMatchObject({ type: "plan.create", exerciseIds: ["e2", "e1"] });
    expect(mockRouter.back).toHaveBeenCalled();
    expect(getDraft("new")).toBeNull();
  });

  it("shows the body map of the plan and updates it when an exercise goes (#151)", async () => {
    world();
    await renderThemed(<PlanFormScreen />);
    expect(screen.queryByTestId("muscle-map-toggle")).toBeNull();
    await act(async () => appendToDraft("new", { id: "e1", name: "Wyciskanie", muscleGroups: ["CHEST"] }));
    await fireEvent.press(screen.getByTestId("muscle-map-toggle"));
    expect(screen.getByText("Klatka piersiowa 1")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("plan-row-remove-e1"));
    expect(screen.queryByTestId("muscle-map-toggle")).toBeNull();
  });

  it("removes an exercise; there is no public switch, so a private exercise is fine (#403)", async () => {
    world();
    await renderThemed(<PlanFormScreen />);
    expect(screen.queryByTestId("plan-public")).toBeNull();
    expect(screen.queryByText("Publiczny plan")).toBeNull();
    await fireEvent.changeText(screen.getByTestId("plan-name"), "Plan A");
    await act(async () => appendToDraft("new", { id: "e1", name: "Wyciskanie", muscleGroups: [] }));
    await act(async () => appendToDraft("new", { id: "mine", name: "Moje własne", muscleGroups: [] }));
    await fireEvent.press(screen.getByTestId("plan-row-remove-e1"));
    expect(screen.getByTestId("plan-count")).toHaveTextContent("(1/50)");
    await fireEvent.press(screen.getByTestId("plan-submit"));
    expect(screen.queryByTestId("plan-error")).toBeNull();
  });

  it("shows the local (server-worded) reason when the name is taken", async () => {
    const { ctx } = world();
    createPlan(ctx, { name: "Plan A", exerciseIds: ["e1"], isPublic: false });
    await renderThemed(<PlanFormScreen />);
    await fireEvent.changeText(screen.getByTestId("plan-name"), "Plan A");
    await act(async () => appendToDraft("new", { id: "e1", name: "Wyciskanie", muscleGroups: [] }));
    await fireEvent.press(screen.getByTestId("plan-submit"));
    expect(screen.getByText("Plan with this name already exists")).toBeOnTheScreen();
  });

  it("edits an existing plan (update op) and keeps the draft when the screen is remounted", async () => {
    const { ctx, db } = world();
    const plan = createPlan(ctx, { name: "Plan A", exerciseIds: ["e1"], isPublic: false });
    const first = await renderThemed(<PlanFormScreen editId={plan.id} />);
    await fireEvent.changeText(screen.getByTestId("plan-name"), "Plan B");
    await first.unmount();
    await renderThemed(<PlanFormScreen editId={plan.id} />);
    expect(screen.getByTestId("plan-name").props.value).toBe("Plan B");
    expect(screen.getByTestId("plan-versions-open")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("plan-submit"));
    expect(getPlan(db, plan.id)?.name).toBe("Plan B");
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "plan.update", name: "Plan B" });
  });
});

describe("PlanFormScreen audience (ADR 060)", () => {
  it("every user picks 'Dla kogo' (Dla każdego by default); it is stored and sent with plan.create and plan.update", async () => {
    const { db } = world();
    await renderThemed(<PlanFormScreen />);
    expect(screen.getByTestId("plan-audience-UNISEX")).toHaveProp("accessibilityState", { selected: true });
    await fireEvent.press(screen.getByTestId("plan-audience-FEMALE"));
    await fireEvent.changeText(screen.getByTestId("plan-name"), "Plan K");
    await act(async () => appendToDraft("new", { id: "e1", name: "Wyciskanie", muscleGroups: ["CHEST"] }));
    await fireEvent.press(screen.getByTestId("plan-submit"));
    const [plan] = listAllPlans(db);
    expect(plan).toMatchObject({ creatorUserId: "u1", audience: "FEMALE" });
    expect(outboxOps(db)[0]).toMatchObject({ type: "plan.create", audience: "FEMALE" });

    await renderThemed(<PlanFormScreen editId={plan!.id} />);
    expect(screen.getByTestId("plan-audience-FEMALE")).toHaveProp("accessibilityState", { selected: true });
    await fireEvent.press(screen.getByTestId("plan-audience-MALE"));
    await fireEvent.press(screen.getByTestId("plan-submit"));
    expect(getPlan(db, plan!.id)?.audience).toBe("MALE");
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "plan.update", audience: "MALE" });
  });
});

describe("PlanFormScreen alternatives (#295)", () => {
  it("adds up to 2 through the picker, never the exercise itself or twice, removes them and saves the map", async () => {
    const { db } = world();
    await renderThemed(<PlanFormScreen />);
    await fireEvent.changeText(screen.getByTestId("plan-name"), "Nogi");
    await act(async () => appendToDraft("new", { id: "e1", name: "Wyciskanie", muscleGroups: [] }));
    await fireEvent.press(screen.getByTestId("plan-alt-add-e1"));
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: "/exercise-picker", params: { planKey: "new", alternativeFor: "e1" } });
    await act(async () => addAlternativeToDraft("new", "e1", { id: "e2", name: "Martwy ciąg" }));
    await act(async () => addAlternativeToDraft("new", "e1", { id: "e2", name: "Martwy ciąg" })); // duplicate
    await act(async () => addAlternativeToDraft("new", "e1", { id: "e1", name: "Wyciskanie" })); // itself
    expect(screen.getByTestId("plan-alternatives-e1")).toHaveTextContent(/lubMartwy ciąg/);
    await act(async () => addAlternativeToDraft("new", "e1", { id: "mine", name: "Moje własne" }));
    expect(screen.queryByTestId("plan-alt-add-e1")).toBeNull(); // 2 is the limit
    await act(async () => addAlternativeToDraft("new", "e1", { id: "x", name: "X" }));
    expect(getDraft("new")?.items[0]?.alternatives?.map((a) => a.id)).toEqual(["e2", "mine"]);
    await fireEvent.press(screen.getByTestId("plan-alt-remove-e1-e2"));
    expect(screen.getByTestId("plan-alt-add-e1")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("plan-submit"));
    const plan = listAllPlans(db)[0]!;
    expect(plan.items[0]?.alternativeExerciseIds).toEqual(["mine"]);
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "plan.create", alternatives: { e1: ["mine"] } });
  });

  it("an edited plan starts with its alternatives and sends the full map; removing the exercise drops them", async () => {
    const { ctx, db } = world();
    const plan = createPlan(ctx, { name: "Plan A", exerciseIds: ["e1", "e2"], alternatives: { e1: ["mine"] }, isPublic: false });
    await renderThemed(<PlanFormScreen editId={plan.id} />);
    expect(screen.getByTestId("plan-alternatives-e1")).toHaveTextContent(/Moje własne/);
    await fireEvent.press(screen.getByTestId("plan-row-remove-e1"));
    await fireEvent.press(screen.getByTestId("plan-submit"));
    expect(getPlan(db, plan.id)?.items.map((i) => [i.exerciseId, i.alternativeExerciseIds])).toEqual([["e2", []]]);
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "plan.update", exerciseIds: ["e2"], alternatives: { e2: [] } });
  });
});

describe("PlanFormScreen supersets (#341)", () => {
  const addThree = async () => {
    await act(async () => appendToDraft("new", { id: "e1", name: "Wyciskanie", muscleGroups: [] }));
    await act(async () => appendToDraft("new", { id: "e2", name: "Martwy ciąg", muscleGroups: [] }));
    await act(async () => appendToDraft("new", { id: "mine", name: "Moje własne", muscleGroups: [] }));
  };

  it("the row menu pairs with any exercise (partner moves after it), 'Rozłącz' unlinks; the pair is saved as supersetGroups", async () => {
    const { db } = world();
    await renderThemed(<PlanFormScreen />);
    await fireEvent.changeText(screen.getByTestId("plan-name"), "Klatka");
    await addThree();
    expect(screen.queryByText("⇄ Połącz w superserię z następnym")).toBeNull(); // no link buttons between rows (ADR 051)
    await fireEvent.press(screen.getByTestId("plan-row-more-e1"));
    await fireEvent.press(screen.getByTestId("plan-row-superset-link-e1"));
    expect(screen.getByText("Z czym połączyć Wyciskanie?")).toBeOnTheScreen();
    expect(screen.queryByTestId("plan-superset-pick-e1")).toBeNull(); // not itself
    await fireEvent.press(screen.getByTestId("plan-superset-pick-mine")); // not a neighbour: it moves right after e1
    expect(screen.getByTestId("plan-superset-frame-e1")).toBeOnTheScreen();
    expect(screen.getByTestId("plan-superset-frame-mine")).toBeOnTheScreen();
    expect(screen.getByText("⇄ SUPERSERIA")).toBeOnTheScreen();
    expect(screen.getByText("Rozłącz")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("plan-row-more-e2"));
    expect(screen.queryByTestId("plan-row-superset-link-e2")).toBeNull(); // nobody unpaired left to pair with
    await fireEvent.press(screen.getByTestId("plan-row-menu-cancel"));
    await fireEvent.press(screen.getByTestId("plan-submit"));
    const ops = outboxOps(db).filter((o) => o.type === "plan.create");
    const groups = (ops[0]!.supersetGroups ?? {}) as Record<string, string>;
    expect(Object.keys(groups).sort()).toEqual(["e1", "mine"]);
    expect(groups.e1).toBe(groups.mine);
    expect(listAllPlans(db)[0]!.items.map((i) => [i.exerciseId, !!i.supersetGroup])).toEqual([["e1", true], ["mine", true], ["e2", false]]);
  });

  it("the menu of a paired row unlinks the pair", async () => {
    const { ctx } = world();
    const plan = createPlan(ctx, { name: "Plan M", exerciseIds: ["e1", "e2", "mine"], supersetGroups: { e1: "g", e2: "g" }, isPublic: false });
    await renderThemed(<PlanFormScreen editId={plan.id} />);
    await fireEvent.press(screen.getByTestId("plan-row-more-e2"));
    expect(screen.queryByTestId("plan-row-superset-link-e2")).toBeNull();
    await fireEvent.press(screen.getByTestId("plan-row-superset-unlink-e2"));
    expect(screen.queryByTestId("plan-superset-frame-e1")).toBeNull();
  });

  it("unlinking sends an empty map on update; a reorder moves the pair as one block", async () => {
    const { ctx, db } = world();
    const plan = createPlan(ctx, { name: "Plan A", exerciseIds: ["e1", "e2", "mine"], supersetGroups: { e1: "g", e2: "g" }, isPublic: false });
    await renderThemed(<PlanFormScreen editId={plan.id} />);
    expect(screen.getByTestId("plan-superset-frame-e1")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("plan-superset-unlink-e1"));
    expect(screen.queryByTestId("plan-superset-frame-e1")).toBeNull();
    await fireEvent.press(screen.getByTestId("plan-submit"));
    expect(outboxOps(db).at(-1)).toMatchObject({ type: "plan.update", supersetGroups: {} });

    clearDraft();
    const second = createPlan(ctx, { name: "Plan B", exerciseIds: ["e1", "e2", "mine"], supersetGroups: { e1: "h", e2: "h" }, isPublic: false });
    await renderThemed(<PlanFormScreen editId={second.id} />);
    await act(async () => {
      screen.getByTestId("plan-row-handle-e2").props.onAccessibilityAction({ nativeEvent: { actionName: "increment" } }); // the e1+e2 block moves below "mine"
    });
    expect(screen.getByTestId("plan-superset-frame-e1")).toBeOnTheScreen(); // the pair stays together
    await fireEvent.press(screen.getByTestId("plan-submit"));
    const last = outboxOps(db).at(-1) as { exerciseIds: string[]; supersetGroups: Record<string, string> };
    expect(last.exerciseIds).toEqual(["mine", "e1", "e2"]);
    expect(Object.keys(last.supersetGroups).sort()).toEqual(["e1", "e2"]);
  });
});

describe("loadPlanHistory", () => {
  const versions = [{ version: 1, name: "A", shortName: null, isPublic: false, exercises: [], createdAt: "2026-01-01T00:00:00.000Z" }];
  const memory = (): KvStore & { data: Map<string, string> } => {
    const data = new Map<string, string>();
    return { data, getItemSync: (k) => data.get(k) ?? null, setItemSync: (k, v) => void data.set(k, v) };
  };

  it("downloads and keeps a copy for offline use", async () => {
    const store = memory();
    const online = { get: async () => ({ data: versions }), post: async () => undefined } as never;
    expect(await loadPlanHistory(online, store, "u1", "p1")).toEqual({ versions, cached: false });
    const offline = { get: async () => { throw new NetworkError("down"); }, post: async () => undefined } as never;
    expect(await loadPlanHistory(offline, store, "u1", "p1")).toEqual({ versions, cached: true });
  });
  it("says it is unavailable offline without a copy, and passes server refusals through", async () => {
    const offline = { get: async () => { throw new NetworkError("down"); }, post: async () => undefined } as never;
    await expect(loadPlanHistory(offline, memory(), "u1", "p1")).rejects.toThrow(HISTORY_UNAVAILABLE_TEXT);
    const refused = { get: async () => { throw new HttpError(403, "Brak dostępu", null); }, post: async () => undefined } as never;
    await expect(loadPlanHistory(refused, memory(), "u1", "p1")).rejects.toThrow("Brak dostępu");
  });
});

describe("plan versions (ADR 046)", () => {
  const serverVersion = (version: number, createdAt: string, ids: string[]) => ({
    version,
    name: "Plan A",
    shortName: null,
    isPublic: false,
    exercises: ids.map((id) => ({ exerciseId: id, name: id })),
    createdAt,
  });
  const done = (db: Db, id: string, planId: string, workoutDate: string, workoutPlanVersion: number | null, sets: number, name: string | null = null) => {
    db.insert(workouts).values({ id, userId: "u1", workoutDate, status: "COMPLETED", workoutName: name, workoutPlanId: planId, workoutPlanVersion, skippedPlanExerciseIds: [], createdAt: workoutDate, updatedAt: workoutDate }).run();
    db.insert(workoutItems).values({ id: `${id}-i`, workoutId: id, exerciseId: "e1", orderInWorkout: 1, createdAt: workoutDate, updatedAt: workoutDate }).run();
    for (let n = 1; n <= sets; n++) {
      db.insert(workoutSets).values({ id: `${id}-s${n}`, itemId: `${id}-i`, setNumber: n, weight: "50", repetitions: 5, createdAt: workoutDate, updatedAt: workoutDate }).run();
    }
  };

  it("startPlanVersion raises the version, queues plan.newVersion, and a workout started from the plan stores the version", () => {
    const { ctx, db } = world();
    const plan = createPlan(ctx, { name: "Plan A", exerciseIds: ["e1"], isPublic: false });
    expect(plan.currentVersion).toBe(1);
    const w1 = createWorkout(ctx, { workoutPlanId: plan.id });
    expect(w1.workoutPlanVersion).toBe(1);
    expect(startPlanVersion(ctx, plan.id).currentVersion).toBe(2);
    const w2 = createWorkout(ctx, { workoutPlanId: plan.id });
    expect(w2.workoutPlanVersion).toBe(2);
    expect(createWorkout(ctx, {}).workoutPlanVersion).toBeNull();
    const ops = outboxOps(db);
    expect(ops.filter((o) => o.type === "plan.newVersion")).toEqual([expect.objectContaining({ id: plan.id })]);
    expect(ops.filter((o) => o.type === "workout.create").map((o) => o.workoutPlanVersion)).toEqual([1, 2, undefined]);
    for (const op of ops.filter((o) => o.type === "plan.newVersion" || o.type === "workout.create")) expect({ type: op.type, issues: operationSchema.safeParse(op).error?.issues }).toEqual({ type: op.type, issues: undefined });
  });

  it("a normal edit keeps the version; only the owner (or an admin for a built-in plan) can start one", () => {
    const { ctx, db } = world();
    const plan = createPlan(ctx, { name: "Plan A", exerciseIds: ["e1"], isPublic: false });
    expect(getPlan(db, plan.id)?.currentVersion).toBe(1);
    db.insert(plans).values({ id: "builtin", name: "Gotowy", creatorUserId: null, isPublic: true, isFavorite: false, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" }).run();
    db.insert(plans).values({ id: "other", name: "Cudzy", creatorUserId: "u2", isPublic: true, isFavorite: false, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" }).run();
    expect(() => startPlanVersion(ctx, "builtin")).toThrow("Możesz tworzyć wersje tylko własnych planów");
    expect(() => startPlanVersion(ctx, "other")).toThrow("Możesz tworzyć wersje tylko własnych planów");
    expect(() => startPlanVersion(ctx, "missing")).toThrow("Nie znaleziono planu");
    expect(outboxOps(db).filter((o) => o.type === "plan.newVersion")).toEqual([]);
  });

  it("an admin can start a version of a built-in plan", () => {
    const { ctx, db } = world(true);
    db.insert(plans).values({ id: "builtin", name: "Gotowy", creatorUserId: null, isPublic: true, isFavorite: false, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" }).run();
    expect(startPlanVersion(ctx, "builtin").currentVersion).toBe(2);
  });

  it("the plan card shows 'Wersja N' from the second version; the '⋯' menu asks before creating one", async () => {
    const { ctx, db } = world();
    const plan = createPlan(ctx, { name: "Plan A", exerciseIds: ["e1"], isPublic: false });
    const first = await renderThemed(<PlansScreen />);
    expect(screen.queryByText(/Wersja/)).toBeNull();
    await fireEvent.press(screen.getByTestId(`plan-more-${plan.id}`));
    await fireEvent.press(screen.getByTestId(`plan-new-version-${plan.id}`));
    // iOS drops a window opened while the menu still fades out.
    expect(screen.queryByTestId("new-version-confirm")).toBeNull();
    expect(await screen.findByText("Nowa wersja zacznie się bez historii treningów. Poprzednie wersje zostaną w historii.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("new-version-cancel"));
    expect(getPlan(db, plan.id)?.currentVersion).toBe(1);

    await fireEvent.press(screen.getByTestId(`plan-more-${plan.id}`));
    await fireEvent.press(screen.getByTestId(`plan-new-version-${plan.id}`));
    await fireEvent.press(await screen.findByTestId("new-version-confirm"));
    expect(getPlan(db, plan.id)?.currentVersion).toBe(2);
    await first.unmount();
    await renderThemed(<PlansScreen />); // the app re-reads the database; the test mock does not subscribe
    expect(screen.getByTestId(`plan-meta-${plan.id}`)).toHaveTextContent(/Wersja 2/);
  });

  it("a plan the user cannot edit has no 'Utwórz nową wersję' in its menu", async () => {
    const { db } = world();
    db.insert(plans).values({ id: "builtin", name: "Gotowy", creatorUserId: null, isPublic: true, isFavorite: false, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" }).run();
    await renderThemed(<PlansScreen />);
    await fireEvent.press(screen.getByTestId("plans-tab-builtin"));
    expect(screen.queryByTestId("plan-more-builtin")).toBeNull();
    expect(screen.queryByTestId("plan-new-version-builtin")).toBeNull();
  });

  it("the editor shows the version, starts a new one after the question, and waits for unsaved changes", async () => {
    const { ctx, db } = world();
    const plan = createPlan(ctx, { name: "Plan A", exerciseIds: ["e1"], isPublic: false });
    await renderThemed(<PlanFormScreen editId={plan.id} />);
    expect(screen.getByTestId("plan-form-version")).toHaveTextContent("Wersja 1");
    await fireEvent.press(screen.getByTestId("plan-new-version-open"));
    await fireEvent.press(screen.getByTestId("new-version-confirm"));
    expect(getPlan(db, plan.id)?.currentVersion).toBe(2);

    await fireEvent.changeText(screen.getByTestId("plan-name"), "Plan B");
    expect(screen.getByText("Najpierw zapisz zmiany")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("plan-new-version-open"));
    expect(screen.queryByTestId("new-version-confirm")).toBeNull();
    expect(getPlan(db, plan.id)?.currentVersion).toBe(2);
  });

  it("a new plan has no version row", async () => {
    world();
    await renderThemed(<PlanFormScreen />);
    expect(screen.queryByTestId("plan-form-version")).toBeNull();
  });

  const versionsWorld = async () => {
    const { ctx, db } = world();
    const plan = createPlan(ctx, { name: "Plan A", exerciseIds: ["e1"], isPublic: false });
    startPlanVersion(ctx, plan.id);
    done(db, "w1", plan.id, "2026-01-10T10:00:00.000Z", 1, 3, "Push A");
    done(db, "w0", plan.id, "2026-01-05T10:00:00.000Z", null, 2); // before v2 was created: derived version 1
    done(db, "w2", plan.id, "2026-12-01T10:00:00.000Z", 2, 4, "Push B");
    mockApi.get.mockResolvedValue({ data: [serverVersion(2, "2026-01-08T10:00:00.000Z", ["e1", "e3"]), serverVersion(1, "2026-01-01T00:00:00.000Z", ["e1", "e2"])].map((v) => ({ ...v, isCurrent: v.version === 2, workouts: [] })) });
    const onClose = jest.fn();
    await renderThemed(<PlanVersionsModal planId={plan.id} onClose={onClose} />);
    await screen.findByTestId("plan-version-2");
    return { onClose };
  };

  it("'Wersje' lists versions current first with the workout count, without workouts", async () => {
    await versionsWorld();
    expect(screen.getAllByText(/^Wersja \d/).map((n) => n.props.children[0] + n.props.children[1])).toEqual(["Wersja 2", "Wersja 1"]);
    expect(screen.getAllByText(/Bieżąca/)).toHaveLength(1);
    expect(screen.getByText("1 trening")).toBeOnTheScreen();
    expect(screen.getByText("2 treningi")).toBeOnTheScreen();
    expect(screen.queryByText("Push B")).toBeNull();
  });

  it("a version opens its detail with the phone's workouts per version; back returns to the list", async () => {
    await versionsWorld();
    await fireEvent.press(screen.getByTestId("plan-version-1"));
    expect(screen.getByText("Treningi na tej wersji (2)")).toBeOnTheScreen();
    expect(screen.getByText("5 serii łącznie")).toBeOnTheScreen();
    expect(screen.getByText(/Ostatni trening/)).toBeOnTheScreen();
    expect(screen.getByText("Push A")).toBeOnTheScreen();
    expect(screen.getByText(/3 serie/)).toBeOnTheScreen();
    expect(screen.queryByText("Push B")).toBeNull();
    await fireEvent.press(screen.getByTestId("plan-versions-back"));
    expect(screen.getByTestId("plan-version-2")).toBeOnTheScreen();
  });

  it("'Historia zmian' is its own view, reachable from the list and from a detail", async () => {
    await versionsWorld();
    await fireEvent.press(screen.getByTestId("plan-changes-open"));
    expect(screen.getByText("Co zmieniło się między wersjami")).toBeOnTheScreen();
    expect(screen.getByText(/Wersja początkowa/)).toBeOnTheScreen();
    expect(screen.queryByText("Push B")).toBeNull();
    await fireEvent.press(screen.getByTestId("plan-versions-back"));
    await fireEvent.press(screen.getByTestId("plan-version-2"));
    await fireEvent.press(screen.getByTestId("plan-changes-open"));
    expect(screen.getByText("Co zmieniło się między wersjami")).toBeOnTheScreen();
  });

  it("stands in the phone's plan for a version the server has not heard of, and a tap on a workout opens it", async () => {
    const { ctx, db } = world();
    const plan = createPlan(ctx, { name: "Plan A", exerciseIds: ["e1"], isPublic: false });
    startPlanVersion(ctx, plan.id); // created offline: the server's history still ends at version 1
    done(db, "w2", plan.id, "2026-12-01T10:00:00.000Z", 2, 1, "Push B");
    mockApi.get.mockResolvedValue({ data: [{ ...serverVersion(1, "2026-01-01T00:00:00.000Z", ["e1"]), isCurrent: true, workouts: [] }] });
    const onClose = jest.fn();
    await renderThemed(<PlanVersionsModal planId={plan.id} onClose={onClose} />);
    await fireEvent.press(await screen.findByTestId("plan-version-2"));
    expect(screen.getByText("1 seria łącznie")).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId("plan-history-workout-w2"));
    expect(onClose).toHaveBeenCalled();
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/workout/[id]", params: { id: "w2" } });
  });
});

describe("versions of a plan with days (ADR 069)", () => {
  const G = "cccccccc-0000-4000-8000-000000000069";
  const split = (ctx: Ctx) => [
    createPlan(ctx, { name: "Split - Góra", exerciseIds: ["e1"], isPublic: false, programId: G, programName: "Split", dayName: "Góra", dayOrder: 0 }),
    createPlan(ctx, { name: "Split - Dół", exerciseIds: ["e2"], isPublic: false, programId: G, programName: "Split", dayName: "Dół", dayOrder: 1 }),
  ] as const;
  const ex = (...names: string[]) => names.map((name) => ({ exerciseId: name, name }));
  const ver = (version: number, exercises: { exerciseId: string; name: string }[], edits: { at: string; exercises: { exerciseId: string; name: string }[] }[] = []) => ({
    version, name: "x", shortName: null, isPublic: false, exercises, createdAt: "2026-01-01T00:00:00.000Z", edits,
  });
  const newVersionOps = (db: Db) => outboxOps(db).filter((o) => o.type === "plan.newVersion");

  it("the plan card shows the plan's version, its day rows none; 'Edytuj plan' shows it too", async () => {
    const { ctx } = world();
    const [a] = split(ctx);
    startPlanVersion(ctx, a.id);
    await renderThemed(<PlansScreen />);
    expect(screen.getByTestId(`program-${G}`)).toHaveTextContent(/2 dni.*Wersja 2/);
    expect(screen.getAllByText(/Wersja/)).toHaveLength(1);
  });

  it("'Edytuj plan' shows 'Wersja N'", async () => {
    const { ctx } = world();
    const [a] = split(ctx);
    startPlanVersion(ctx, a.id);
    await renderThemed(<ProgramEditScreen programId={G} />);
    expect(screen.getByTestId("program-version")).toHaveTextContent("Wersja 2");
  });

  it("'Utwórz nową wersję planu' asks, then raises every day to the next version", async () => {
    const { ctx, db } = world();
    const [a, b] = split(ctx);
    startPlanVersion(ctx, a.id); // plan v2: Góra v2, Dół v1
    const before = newVersionOps(db).length;
    const toasts: (Toast | null)[] = [];
    const stop = subscribeToast((t) => toasts.push(t));
    await renderThemed(<ProgramEditScreen programId={G} />);
    await fireEvent.press(screen.getByTestId("program-new-version"));
    expect(screen.getByText("Nowa wersja zacznie się bez historii treningów. Poprzednie wersje zostaną w historii.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("new-version-confirm"));
    expect([a, b].map((d) => getPlan(db, d.id)?.currentVersion)).toEqual([3, 3]);
    const ops = newVersionOps(db).slice(before);
    expect(ops.map((o) => o.id)).toEqual([a.id, b.id, b.id]);
    for (const op of ops) expect(operationSchema.safeParse(op).error).toBeUndefined();
    expect(toasts).toEqual([expect.objectContaining({ message: "Utworzono wersję 3" })]);
    hideToast();
    stop();
  });

  it("a new day of a v3 plan joins at version 3", () => {
    const { ctx, db } = world();
    const [a] = split(ctx);
    startPlanVersion(ctx, a.id);
    startPlanVersion(ctx, a.id);
    const before = newVersionOps(db).length;
    const c = createPlan(ctx, { name: "Split - Nogi", exerciseIds: ["e1"], isPublic: false, programId: G, programName: "Split", dayName: "Nogi", dayOrder: 2 });
    expect(getPlan(db, c.id)?.currentVersion).toBe(3);
    const ops = newVersionOps(db).slice(before);
    expect(ops.map((o) => o.id)).toEqual([c.id, c.id]);
    for (const op of ops) expect(operationSchema.safeParse(op).error).toBeUndefined();
    // A plan of its own starts at v1.
    expect(createPlan(ctx, { name: "Solo", exerciseIds: ["e1"], isPublic: false }).currentVersion).toBe(1);
  });

  it("'Wersje planu' lists versions newest first and shows each day's exercises and changes", async () => {
    const { ctx } = world();
    const [a, b] = split(ctx);
    startPlanVersion(ctx, a.id);
    startPlanVersion(ctx, b.id);
    const histories: Record<string, unknown[]> = {
      [a.id]: [ver(1, ex("Wyciskanie")), ver(2, ex("Wyciskanie", "Pompki"))],
      [b.id]: [ver(2, ex("Przysiad"))],
    };
    mockApi.get.mockImplementation(async (url: string) => ({ data: histories[url.split("/")[3]!] }));
    await renderThemed(<ProgramEditScreen programId={G} />);
    await fireEvent.press(screen.getByTestId("program-versions"));
    await waitFor(() => expect(screen.getByTestId("program-version-2")).toHaveTextContent(/Wersja 2.*Bieżąca/));
    const order = screen.getAllByText(/^Wersja \d/).map((n) => n.props.children[1]);
    expect(order.slice(-2)).toEqual([2, 1]);
    await fireEvent.press(screen.getByTestId("program-version-2"));
    expect(screen.getByTestId(`program-version-2-day-${a.id}`)).toHaveTextContent(/Góra.*1\. Wyciskanie.*2\. Pompki.*\+ Pompki/);
    expect(screen.getByTestId(`program-version-2-day-${b.id}`)).toHaveTextContent(/Dół.*1\. Przysiad/);
    expect(screen.getByTestId(`program-version-2-day-${b.id}`)).not.toHaveTextContent(/[+−]/);
    await fireEvent.press(screen.getByTestId("program-version-1"));
    expect(screen.getByTestId(`program-version-1-day-${b.id}`)).toHaveTextContent(/Dół.*Brak tego dnia w tej wersji/);
    mockApi.get.mockReset();
  });

  it("'Historia dnia' shows the changes inside the current version, or that there were none", async () => {
    const { ctx } = world();
    const [a, b] = split(ctx);
    const edits = [
      { at: "2026-12-01T10:00:00.000Z", exercises: ex("Wyciskanie", "Pompki") },
      { at: "2026-12-02T10:00:00.000Z", exercises: ex("Pompki", "Wiosłowanie") },
    ];
    const histories: Record<string, unknown[]> = { [a.id]: [ver(1, ex("Pompki", "Wiosłowanie"), edits)], [b.id]: [ver(1, ex("Przysiad"))] };
    mockApi.get.mockImplementation(async (url: string) => ({ data: histories[url.split("/")[3]!] }));
    await renderThemed(<ProgramEditScreen programId={G} />);
    await fireEvent.press(screen.getByTestId(`program-day-history-${a.id}`));
    expect(screen.getByText("Historia dnia: Góra (wersja 1)")).toBeOnTheScreen();
    await waitFor(() => expect(screen.getByTestId("program-day-history")).toHaveTextContent(/2 grudnia 2026.*\+ Wiosłowanie.*− Wyciskanie/));
    await fireEvent.press(screen.getByLabelText("Zamknij"));
    await fireEvent.press(screen.getByTestId(`program-day-history-${b.id}`));
    await waitFor(() => expect(screen.getByText("Brak zmian w tej wersji")).toBeOnTheScreen());
    mockApi.get.mockReset();
  });

  it("the form of a day of a plan with days has no version buttons", async () => {
    const { ctx } = world();
    const [a] = split(ctx);
    await renderThemed(<PlanFormScreen editId={a.id} />);
    expect(screen.queryByTestId("plan-versions-open")).toBeNull();
    expect(screen.queryByTestId("plan-new-version-open")).toBeNull();
    expect(screen.queryByTestId("plan-form-version")).toBeNull();
  });
});

describe("new plan and extra days (ADR 070)", () => {
  const G = "cccccccc-0000-4000-8000-000000000004";
  const split = (ctx: Ctx) => [
    createPlan(ctx, { name: "FBW - A", exerciseIds: ["e1"], isPublic: false, programId: G, programName: "FBW", dayName: "A", dayOrder: 0 }),
    createPlan(ctx, { name: "FBW - B", exerciseIds: ["e2"], isPublic: false, programId: G, programName: "FBW", dayName: "B", dayOrder: 1 }),
  ] as const;

  it("'+ Nowy plan' asks for a name, rejects a taken or short one and opens a draft 'Edytuj plan' without saving anything", async () => {
    const { ctx } = world();
    split(ctx);
    createPlan(ctx, { name: "Push", exerciseIds: ["e1"], isPublic: false });
    const before = outboxOps(ctx.db).length;
    await renderThemed(<PlansScreen />);
    await fireEvent.press(screen.getByTestId("plan-create"));
    await fireEvent.press(screen.getByTestId("new-plan-submit"));
    expect(screen.getByText("Nazwa planu musi mieć co najmniej 3 znaki")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("new-plan-name"), " fbw ");
    await fireEvent.press(screen.getByTestId("new-plan-submit"));
    expect(screen.getByText("Masz już plan o tej nazwie")).toBeOnTheScreen(); // a plan with days of that name
    await fireEvent.changeText(screen.getByTestId("new-plan-name"), "Push");
    await fireEvent.press(screen.getByTestId("new-plan-submit"));
    expect(screen.getByText("Masz już plan o tej nazwie")).toBeOnTheScreen(); // a one-day plan of that name
    await fireEvent.changeText(screen.getByTestId("new-plan-name"), " Split ");
    await fireEvent.press(screen.getByTestId("new-plan-submit"));
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: "/program-edit", params: { programId: expect.stringMatching(/^bbbbbbbb-/), programName: "Split" } });
    expect(outboxOps(ctx.db)).toHaveLength(before);
  });

  it("a draft plan: its name, no days yet, no auto-back; '+ Dodaj dzień' opens the form for its first day; renaming stays local", async () => {
    const { ctx } = world();
    await renderThemed(<ProgramEditScreen programId={G} draftName="Split" />);
    expect(screen.getByTestId("program-name").props.value).toBe("Split");
    expect(screen.getByTestId("program-days-empty")).toHaveTextContent("Plan nie ma jeszcze dni. Dodaj pierwszy dzień.");
    expect(screen.queryByTestId("program-delete")).toBeNull();
    expect(mockRouter.back).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId("program-name"), "Split 2");
    expect(screen.queryByTestId("program-name-save")).toBeNull();
    await fireEvent.press(screen.getByTestId("program-add-day"));
    expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: "/plan-form", params: { programId: G, programName: "Split 2" } });
    expect(outboxOps(ctx.db)).toHaveLength(0);
    expect(listAllPlans(ctx.db)).toHaveLength(0);
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it("the active plan's card has one main button for today's day; its workout starts empty (ADR 083)", async () => {
    const { ctx } = world();
    const [a] = split(ctx);
    setActivePlan(ctx, G);
    await renderThemed(<PlansScreen />);
    expect(screen.getByTestId("plan-start-today")).toHaveTextContent("Rozpocznij A");
    await fireEvent.press(screen.getByTestId("plan-start-today"));
    expect(getActiveWorkout(ctx.db)).toMatchObject({ workoutPlanId: a.id, items: [] });
  });

  it("a running workout with a set is finished before the other one starts; the big button goes back to it (ADR 185)", async () => {
    const { ctx } = world();
    const [a, b] = split(ctx);
    setActivePlan(ctx, G);
    const running = createWorkout(ctx, { workoutPlanId: a.id });
    const item = addItem(ctx, running.id, "e1");
    addSet(ctx, item.id, { weight: 60, repetitions: 8 });
    const navigate = jest.fn();
    (mockRouter as Record<string, unknown>).navigate = navigate;
    await renderThemed(<PlansScreen />);
    expect(screen.getByTestId("plan-start-today")).toHaveTextContent("Wróć do treningu");
    await fireEvent.press(screen.getByTestId("plan-start-today"));
    expect(navigate).toHaveBeenCalledWith({ pathname: "/workout/[id]", params: { id: running.id } });
    await press(`plan-start-${b.id}`);
    await fireEvent.press(screen.getByTestId("running-switch"));
    expect(getActiveWorkout(ctx.db)).toMatchObject({ workoutPlanId: b.id });
    expect(ctx.db.select().from(workouts).all().find((w) => w.id === running.id)).toMatchObject({ status: "COMPLETED" });
  });

  it("the active plan's other day starts from its row; an extra day shows 'Dodatkowy'", async () => {
    const { ctx } = world();
    const [a, b] = split(ctx);
    ctx.db.update(plans).set({ dayOptional: true }).where(eq(plans.id, b.id)).run();
    setActivePlan(ctx, G);
    await renderThemed(<PlansScreen />);
    expect(screen.getByTestId(`plan-extra-${b.id}`)).toHaveTextContent(/Dodatkowy/);
    expect(screen.queryByTestId(`plan-extra-${a.id}`)).toBeNull();
    expect(screen.getByTestId(`plan-${a.id}`)).toHaveTextContent(/Dziś/);
    expect(screen.queryByTestId(`plan-start-${a.id}`)).toBeNull(); // today's day has the main button
    expect(screen.getByTestId(`plan-start-${b.id}`)).toHaveStyle({ minHeight: 44 });
    await press(`plan-start-${b.id}`);
    expect(getActiveWorkout(ctx.db)).toMatchObject({ workoutPlanId: b.id });
  });

  it("'Dodatkowy' on 'Edytuj plan' marks the day extra with a plan.update, no new version", async () => {
    const { ctx } = world();
    const [, b] = split(ctx);
    const before = outboxOps(ctx.db).length;
    await renderThemed(<ProgramEditScreen programId={G} />);
    const toggle = screen.getByTestId(`program-day-optional-${b.id}`);
    expect(toggle).not.toBeSelected();
    await fireEvent.press(toggle);
    expect(getPlan(ctx.db, b.id)).toMatchObject({ dayOptional: true, currentVersion: 1 });
    const ops = outboxOps(ctx.db).slice(before);
    expect(ops.map((o) => ({ type: o.type, id: o.id, dayOptional: o.dayOptional }))).toEqual([{ type: "plan.update", id: b.id, dayOptional: true }]);
    for (const op of ops) expect(operationSchema.safeParse(op).error).toBeUndefined();
  });
});
