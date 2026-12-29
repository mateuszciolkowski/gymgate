// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { PlansScreen } from "./PlansScreen";

const data = vi.hoisted(() => ({
  plans: [{ id: "p1", name: "Push dzień", shortName: "Push", creatorUserId: "u1", isPublic: false, isFavorite: true, items: [], createdAt: "", updatedAt: "" }],
  deletePlan: vi.fn(() => Promise.resolve()),
  createPlanVersion: vi.fn(() => Promise.resolve()),
  duplicatePlan: vi.fn((_id: string, name?: string) => Promise.resolve({ id: "copy", name })),
  exercises: [] as { id: string; name: string }[],
  favoritePlan: vi.fn<(id: string) => Promise<void>>(() => Promise.resolve()),
  unfavoritePlan: vi.fn<(id: string) => Promise<void>>(() => Promise.resolve()),
  workouts: [],
  updatePlan: vi.fn<(id: string, data: object) => Promise<void>>(() => Promise.resolve()),
}));
const auth = vi.hoisted(() => ({ user: { id: "u1", activePlanKey: null as string | null }, setActivePlanKey: vi.fn<(key: string | null) => Promise<void>>(() => Promise.resolve()) }));
vi.mock("@/contexts/data", () => ({ useData: () => data }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => auth }));
const plan = (id: string, name: string, over: Record<string, unknown> = {}) => ({ id, name, shortName: null, creatorUserId: "u1", isPublic: false, isFavorite: false, items: [], createdAt: "", updatedAt: "", ...over });
const renderScreen = (props: Partial<Parameters<typeof PlansScreen>[0]> = {}) =>
  render(<PlansScreen onCreatePlan={vi.fn()} onEditPlan={vi.fn()} onEditProgram={vi.fn()} onStartWorkout={vi.fn()} {...props} />);
/** Five more plans: search and sorting show from six (ADR 081). */
const fill = (over: Record<string, unknown> = {}) => ["Z1", "Z2", "Z3", "Z4", "Z5"].map((n) => plan(n, n, over));
const planNames = () => screen.queryAllByRole("heading", { level: 3 }).map((h) => h.textContent);
const openMenu = () => fireEvent.click(screen.getByRole("button", { name: "Więcej" }));

describe("PlansScreen delete with undo (ADR 023)", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("hides the plan at once, 'Cofnij' brings it back, and the delete is written after the undo window", () => {
    vi.useFakeTimers();
    renderScreen();
    openMenu();
    fireEvent.click(screen.getByRole("button", { name: "Usuń plan" }));
    expect(screen.queryByText("Push dzień")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cofnij" }));
    expect(screen.getByText("Push dzień")).toBeTruthy();
    act(() => void vi.advanceTimersByTime(6000));
    expect(data.deletePlan).not.toHaveBeenCalled();

    openMenu();
    fireEvent.click(screen.getByRole("button", { name: "Usuń plan" }));
    act(() => void vi.advanceTimersByTime(6000));
    expect(data.deletePlan).toHaveBeenCalledExactlyOnceWith("p1");
  });

  it("offline: the plan stays and the user is told at once (the PWA deletes plans online only)", () => {
    vi.useFakeTimers();
    data.deletePlan.mockClear();
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    renderScreen();
    openMenu();
    fireEvent.click(screen.getByRole("button", { name: "Usuń plan" }));
    expect(screen.getByText("Push dzień")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Cofnij" })).toBeNull();
    act(() => void vi.advanceTimersByTime(6000));
    expect(data.deletePlan).not.toHaveBeenCalled();
    online.mockRestore();
  });
});

describe("PlansScreen names (ADR 024)", () => {
  afterEach(cleanup);

  it("titles the card with the full name, shows the short one beside and finds the plan by either", () => {
    const original = data.plans;
    data.plans = [...original, ...fill()] as never;
    renderScreen();
    expect(screen.getByRole("heading", { name: "Push dzień" })).toBeTruthy();
    expect(screen.getByTestId("plan-meta-p1").textContent).toContain("Skrót: Push");
    const search = screen.getByPlaceholderText(/Szukaj/);
    for (const [query, found] of [["dzień", 1], ["push", 1], ["nogi", 0]] as const) {
      fireEvent.change(search, { target: { value: query } });
      expect(screen.queryAllByRole("heading", { name: "Push dzień" })).toHaveLength(found);
    }
    expect(screen.getByText("Nic nie pasuje")).toBeTruthy();
    data.plans = original;
  });
});

describe("PlansScreen alternatives (#295)", () => {
  afterEach(cleanup);

  it("lists an exercise's alternatives under it and skips deleted ones", () => {
    const original = data.plans;
    data.plans = [{
      ...original[0],
      items: [{ id: "i1", planId: "p1", exerciseId: "bench", orderInPlan: 0, alternativeExerciseIds: ["dbpress", "gone"], exercise: { id: "bench", name: "Wyciskanie", muscleGroups: [] } }],
    }] as never;
    data.exercises = [{ id: "dbpress", name: "Wyciskanie hantli" }];
    renderScreen();
    fireEvent.click(screen.getByRole("heading", { name: "Ćwiczenia" }));
    expect(screen.getByText("Zamiennie: Wyciskanie hantli")).toBeTruthy();
    data.plans = original;
    data.exercises = [];
  });
});

describe("PlansScreen supersets (#341)", () => {
  afterEach(cleanup);

  it("marks a superset pair in the plan preview", () => {
    const original = data.plans;
    const item = (id: string, order: number, name: string, group: string | null) => ({ id, planId: "p1", exerciseId: id, orderInPlan: order, supersetGroup: group, exercise: { id, name, muscleGroups: [] } });
    data.plans = [{ ...original[0], items: [item("a", 0, "Wyciskanie", "g1"), item("b", 1, "Rozpiętki", "g1"), item("c", 2, "Przysiad", null)] }] as never;
    renderScreen();
    fireEvent.click(screen.getByRole("heading", { name: "Ćwiczenia" }));
    expect(screen.getByTestId("plan-preview-superset-a").textContent).toBe("A1");
    expect(screen.getByTestId("plan-preview-superset-b").textContent).toBe("A2");
    expect(screen.queryByTestId("plan-preview-superset-c")).toBeNull();
    data.plans = original;
  });
});

describe("PlansScreen layout (#123)", () => {
  afterEach(() => {
    cleanup();
    data.plans = original;
  });
  const original = data.plans;

  it("has a header button instead of the big one and no star banner; three tabs with counts on Moje and Gotowe", () => {
    data.plans = [plan("p1", "Mój"), plan("b1", "Wbudowany", { creatorUserId: null }), plan("b2", "Wbudowany 2", { creatorUserId: null })] as never;
    const onCreatePlan = vi.fn();
    renderScreen({ onCreatePlan });
    fireEvent.click(screen.getByRole("button", { name: "+ Nowy plan" }));
    expect(screen.getByRole("dialog", { name: "Nowy plan" })).toBeTruthy();
    expect(onCreatePlan).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Zamknij" }));
    expect(screen.queryByText("Stwórz nowy plan")).toBeNull();
    expect(screen.queryByText(/Zaznacz gwiazdkę/)).toBeNull();
    expect(screen.getAllByRole("button").filter((b) => /^(Moje|Gotowe|Społeczność|Ulubione)/.test(b.textContent ?? "")).map((b) => b.textContent)).toEqual([
      "Moje · 1",
      "Gotowe · 2",
    ]); // no "Społeczność" tab (#403)
  });

  it("opens on the first non-empty tab", () => {
    data.plans = [plan("b1", "Wbudowany", { creatorUserId: null })] as never;
    renderScreen();
    expect(screen.getByRole("heading", { name: "Wbudowany" })).toBeTruthy();
  });

  it("orders 'Moje': the active plan, favourites (marked), the rest; only the active one is open (ADR 081)", () => {
    data.plans = [plan("p1", "Ala"), plan("p2", "Ola", { isFavorite: true }), plan("p3", "Zoja")] as never;
    auth.user.activePlanKey = "p3";
    renderScreen();
    expect(planNames()).toEqual(["Zoja", "Ola", "Ala"]);
    expect(screen.getAllByRole("img", { name: "Ulubiony" })).toHaveLength(1);
    expect(screen.getByTestId("plan-active-label-p3").textContent).toBe("Aktywny");
    expect(screen.getAllByRole("button", { name: "Rozpocznij trening" })).toHaveLength(1);

    const ala = () => screen.getByRole("button", { name: /^Ala/ });
    expect(ala().getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(ala());
    expect(ala().getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByTestId("plan-active-p1")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Ola/ }));
    expect(ala().getAttribute("aria-expanded")).toBe("false"); // one more plan at a time beside the active one
    expect(screen.getByTestId("plan-start-today")).toBeTruthy();
    auth.user.activePlanKey = null;
  });

  it("shows search and sorting only from six plans", () => {
    data.plans = [plan("p1", "Mój"), ...fill().slice(1)] as never;
    renderScreen();
    expect(screen.queryByPlaceholderText(/Szukaj/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Sortuj" })).toBeNull();
    cleanup();
    data.plans = [plan("p1", "Mój"), ...fill()] as never;
    renderScreen();
    fireEvent.click(screen.getByRole("button", { name: "Sortuj" }));
    fireEvent.click(screen.getByRole("button", { name: "Z-A" }));
    expect(planNames()[0]).toBe("Z5");
  });

  it("keeps edit reachable in the '⋯' menu of an own plan; a built-in plan has no menu, only 'Dodaj do moich planów' (#402)", () => {
    data.plans = [plan("p1", "Mój"), plan("b1", "Wbudowany", { creatorUserId: null })] as never;
    const onEditPlan = vi.fn();
    renderScreen({ onEditPlan });
    expect(screen.queryByRole("button", { name: "Edytuj plan" })).toBeNull();
    openMenu();
    expect(screen.queryByRole("button", { name: /Duplikuj/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Edytuj plan" }));
    expect(onEditPlan).toHaveBeenCalledWith(expect.objectContaining({ id: "p1" }));
    expect(screen.queryByRole("button", { name: "Usuń plan" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Gotowe/ }));
    expect(screen.queryByRole("button", { name: "Więcej" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Rozpocznij trening" })).toBeNull();
    expect(screen.getByRole("button", { name: "Dodaj do moich planów" })).toBeTruthy();
  });

  it("starts a workout from the card", () => {
    data.plans = [plan("p1", "Mój")] as never;
    const onStartWorkout = vi.fn();
    renderScreen({ onStartWorkout });
    fireEvent.click(screen.getByRole("button", { name: "Zacznij trening: Mój" }));
    expect(onStartWorkout).toHaveBeenLastCalledWith(expect.objectContaining({ id: "p1" }));
    cleanup();
    auth.user.activePlanKey = "p1";
    renderScreen({ onStartWorkout });
    fireEvent.click(screen.getByRole("button", { name: "Rozpocznij trening" }));
    expect(onStartWorkout).toHaveBeenCalledTimes(2);
    auth.user.activePlanKey = null;
  });
});

describe("PlansScreen plan versions (ADR 046)", () => {
  afterEach(() => {
    cleanup();
    data.createPlanVersion.mockClear();
  });

  it("shows 'Wersja N' on the card only from the second version", () => {
    const original = data.plans;
    for (const [currentVersion, shown] of [[undefined, false], [1, false], [3, true]] as const) {
      data.plans = [plan("p1", "Push dzień", { currentVersion, isFavorite: true })] as never;
      const { unmount } = renderScreen();
      expect(/Wersja 3/.test(screen.getByTestId("plan-meta-p1").textContent!)).toBe(shown);
      expect(screen.queryByText(/Wersja [12]\b/)).toBeNull();
      unmount();
    }
    data.plans = original;
  });

  it("'Utwórz nową wersję' in the menu asks first, then creates the version of that plan", async () => {
    renderScreen();
    openMenu();
    fireEvent.click(screen.getByRole("button", { name: "Utwórz nową wersję" }));
    expect(screen.getByText("Nowa wersja zacznie się bez historii treningów. Poprzednie wersje zostaną w historii.")).toBeTruthy();
    expect(data.createPlanVersion).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: "Utwórz nową wersję" }).at(-1)!);
    await vi.waitFor(() => expect(data.createPlanVersion).toHaveBeenCalledExactlyOnceWith("p1"));
  });

  it("cancelling the question creates nothing; a plan the user cannot edit has no such item", () => {
    renderScreen();
    openMenu();
    fireEvent.click(screen.getByRole("button", { name: "Utwórz nową wersję" }));
    fireEvent.click(screen.getByRole("button", { name: "Anuluj" }));
    expect(data.createPlanVersion).not.toHaveBeenCalled();
    cleanup();

    const original = data.plans;
    data.plans = [plan("p2", "Gotowy", { creatorUserId: null })] as never;
    renderScreen();
    expect(screen.queryByRole("button", { name: "Więcej" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Utwórz nową wersję" })).toBeNull();
    data.plans = original;
  });
});

describe("PlansScreen built-in plans are templates (#402, ADR 058)", () => {
  const original = data.plans;
  afterEach(() => {
    cleanup();
    data.plans = original;
    data.duplicatePlan.mockClear();
  });
  const builtIns = [
    plan("m", "FBW Mężczyzna - Trening A", { creatorUserId: null, audience: "MALE" }),
    plan("f", "FBW Kobieta - Trening A", { creatorUserId: null, audience: "FEMALE" }),
    plan("u", "Rozciąganie", { creatorUserId: null, audience: "UNISEX" }),
  ];

  it("a card says for whom its plan is; there is no filter above the list (ADR 117)", () => {
    data.plans = builtIns as never;
    renderScreen();
    fireEvent.click(screen.getByRole("button", { name: /Gotowe/ }));
    expect(planNames()).toHaveLength(3);
    expect(screen.queryByRole("group", { name: "Dla kogo" })).toBeNull();
    expect(screen.getByText(/Dla każdego/)).toBeTruthy();
  });

  it("one card per plan: for whom and how many days are switched in it, the shown variant is copied (ADR 113, 117)", () => {
    const days = (programName: string, n: number) => Array.from({ length: n }, (_, i) => plan(`${programName}-${i}`, `${programName} - Dzień ${i + 1}`, { creatorUserId: null, audience: programName.includes("Kobieta") ? "FEMALE" : "MALE", programId: `p-${programName}`, programName, dayName: `Dzień ${i + 1}`, dayOrder: i }));
    data.plans = [...days("FBW Kobieta", 3), ...days("FBW Kobieta 2 dni", 2), ...days("FBW Mężczyzna", 3), ...days("FBW Mężczyzna 2 dni", 2), ...days("Dół Kobieta", 3)] as never;
    renderScreen();
    expect(screen.getByRole("button", { name: "Gotowe · 2" })).toBeTruthy();
    const card = within(screen.getByRole("region", { name: "FBW" })); // first, so open: a plan for women only goes last
    expect(card.getByText("Kilka wariantów · Kobieta i mężczyzna")).toBeTruthy();
    expect(card.getByRole("button", { name: "3 dni" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(card.getByRole("button", { name: "2 dni" }));
    expect(card.queryByText("Dzień 3")).toBeNull();
    fireEvent.click(card.getByRole("button", { name: "Mężczyzna" })); // keeps the two days
    expect(card.getByRole("button", { name: "2 dni" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(card.getByRole("button", { name: "Dodaj do moich planów" }));
    expect(screen.getByDisplayValue("FBW 2 dni")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Dół Kobieta" })).toBeTruthy(); // for women only: nothing to switch
  });

  it("'Dodaj do moich planów' asks for a name (prefilled, free), copies the plan under it and opens 'Moje'", async () => {
    data.plans = [...builtIns, plan("own", "FBW Kobieta - Trening A")] as never;
    renderScreen();
    fireEvent.click(screen.getByRole("button", { name: /Gotowe/ }));
    fireEvent.click(screen.getAllByRole("button", { name: "Dodaj do moich planów" })[0]!); // A-Z: the women's plan first
    const input = screen.getByDisplayValue("FBW Kobieta - Trening A (kopia)");
    fireEvent.change(input, { target: { value: "FBW Kobieta - Trening A" } });
    fireEvent.click(screen.getByRole("button", { name: "Dodaj plan" }));
    expect(screen.getByText("Masz już plan o tej nazwie")).toBeTruthy();
    expect(data.duplicatePlan).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "  Mój FBW  " } });
    fireEvent.click(screen.getByRole("button", { name: "Dodaj plan" }));
    await vi.waitFor(() => expect(data.duplicatePlan).toHaveBeenCalledExactlyOnceWith("f", "Mój FBW", undefined, false));
    // Back on "Moje", the dialog closed.
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

describe("PlansScreen plans with days (ADR 065)", () => {
  afterEach(cleanup);
  const day = (id: string, programId: string, programName: string, dayName: string, dayOrder: number, over: Record<string, unknown> = {}) =>
    plan(id, `${programName} - ${dayName}`, { programId, programName, dayName, dayOrder, ...over });

  it("shows a plan with days as one card with its days in order; each day starts its own workout and shows its exercises; '⋯' opens the plan's edit screen", () => {
    const items = [{ id: "i1", planId: "b", exerciseId: "sq", orderInPlan: 0, exercise: { id: "sq", name: "Przysiad", muscleGroups: [] } }];
    data.plans = [day("b", "g", "Split", "Dół", 1, { items }), plan("solo", "Push"), day("a", "g", "Split", "Góra", 0)] as never;
    const onStartWorkout = vi.fn();
    const onEditProgram = vi.fn();
    renderScreen({ onStartWorkout, onEditProgram });
    expect(screen.getByRole("button", { name: "Moje · 2" })).toBeTruthy();
    // No active plan: the first plan alphabetically is open, "Split" is a row.
    expect(screen.queryByRole("button", { name: "Zacznij trening: Dół" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Split/ }));
    const card = within(screen.getByTestId("program-g"));
    expect(card.getAllByRole("heading", { level: 4 }).map((h) => h.textContent)).toEqual(["Góra", "Dół"]);
    expect(card.getByTestId("plan-meta-g").textContent).toBe("2 dni · jeszcze bez treningu");
    fireEvent.click(card.getByRole("button", { name: "Zacznij trening: Dół" }));
    expect(onStartWorkout).toHaveBeenCalledWith(expect.objectContaining({ id: "b" }));
    expect(card.queryByText("Przysiad")).toBeNull();
    fireEvent.click(card.getByRole("heading", { name: "Dół" }));
    expect(card.getByText("Przysiad")).toBeTruthy();
    // ADR 068: the days are edited from the plan's screen, so the card has one menu and no "+ Dzień".
    expect(card.queryByRole("button", { name: "+ Dzień" })).toBeNull();
    fireEvent.click(card.getByRole("button", { name: "Więcej" }));
    expect(screen.queryByRole("button", { name: "Usuń plan" })).toBeNull(); // deleted on "Edytuj plan"
    fireEvent.click(screen.getByRole("button", { name: "Edytuj plan" }));
    expect(onEditProgram).toHaveBeenCalledExactlyOnceWith("g");
  });

  it("a search matching one day shows the whole plan", () => {
    data.plans = [day("a", "g", "Split", "Góra", 0), day("b", "g", "Split", "Dół", 1), ...fill()] as never;
    renderScreen();
    fireEvent.change(screen.getByPlaceholderText(/Szukaj/), { target: { value: "góra" } });
    expect(planNames()).toEqual(["Split"]);
    expect(screen.getByTestId("plan-meta-g").textContent).toContain("2 dni");
  });

  it("the active plan's card has one main button for today's day (ADR 076)", () => {
    auth.user.activePlanKey = "g";
    data.plans = [day("a", "g", "Split", "Góra", 0), day("b", "g", "Split", "Dół", 1)] as never;
    data.workouts = [{ status: "COMPLETED", workoutPlanId: "a", workoutDate: "2026-12-10T10:00:00.000Z" }] as never;
    const onStartWorkout = vi.fn();
    renderScreen({ onStartWorkout });
    const card = within(screen.getByTestId("program-g"));
    expect(card.getByText("Dziś")).toBeTruthy();
    expect(card.getByTestId("plan-meta-g").textContent).toBe("2 dni · ostatnio 10 gru");
    expect(card.queryByRole("button", { name: "Zacznij trening: Dół" })).toBeNull();
    fireEvent.click(card.getByRole("button", { name: "Rozpocznij Dół" }));
    expect(onStartWorkout).toHaveBeenCalledWith(expect.objectContaining({ id: "b" }));
    cleanup();
    // After a workout today the next day is no longer called today's (#526, ADR 098).
    data.workouts = [{ status: "COMPLETED", workoutPlanId: "a", workoutDate: new Date().toISOString() }] as never;
    renderScreen();
    expect(within(screen.getByTestId("program-g")).getByText("Następny")).toBeTruthy();
    expect(screen.queryByText("Dziś")).toBeNull();
    auth.user.activePlanKey = null;
    data.workouts = [] as never;
  });

  it("'+ Nowy plan' asks for the name only (ADR 070): 3-60 characters, free among own plans, then opens the plan", () => {
    data.plans = [day("a", "g", "Split", "Góra", 0), plan("solo", "Push")] as never;
    const onCreatePlan = vi.fn();
    renderScreen({ onCreatePlan });
    fireEvent.click(screen.getByRole("button", { name: "+ Nowy plan" }));
    const input = screen.getByLabelText("Nazwa planu");
    const create = screen.getByRole("button", { name: "Utwórz" });
    fireEvent.change(input, { target: { value: "FB" } });
    fireEvent.click(create);
    expect(screen.getByText("Nazwa planu musi mieć co najmniej 3 znaki")).toBeTruthy();
    for (const taken of ["split", "Push"]) {
      fireEvent.change(input, { target: { value: taken } });
      fireEvent.click(create);
      expect(screen.getByText("Masz już plan o tej nazwie")).toBeTruthy();
    }
    expect(onCreatePlan).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: " FBW " } });
    fireEvent.click(create);
    expect(onCreatePlan).toHaveBeenCalledExactlyOnceWith("FBW");
    expect(screen.queryByRole("dialog", { name: "Nowy plan" })).toBeNull();
  });

  it("an extra day's card shows 'Dodatkowy' (ADR 070)", () => {
    data.plans = [day("a", "g", "Split", "Góra", 0), day("c", "g", "Split", "Ekstra", 1, { dayOptional: true })] as never;
    renderScreen();
    const card = within(screen.getByTestId("program-g"));
    expect(card.getByTestId("plan-extra-c").textContent).toContain("Dodatkowy");
    expect(card.queryByTestId("plan-extra-a")).toBeNull();
  });

  it("the plan card shows the plan's version (ADR 069); its day cards show none", () => {
    data.plans = [day("a", "g", "Split", "Góra", 0, { currentVersion: 3 }), day("b", "g", "Split", "Dół", 1, { currentVersion: 2 })] as never;
    renderScreen();
    const card = within(screen.getByTestId("program-g"));
    expect(card.getByTestId("plan-meta-g").textContent).toContain("Wersja 3");
    expect(card.getAllByText(/Wersja/)).toHaveLength(1);
    cleanup();

    data.plans = [day("a", "g", "Split", "Góra", 0), day("b", "g", "Split", "Dół", 1)] as never;
    renderScreen();
    expect(screen.queryByText(/Wersja/)).toBeNull();
  });

  it("'Dodaj do moich planów' on a built-in plan with days copies every day into one new plan", async () => {
    data.duplicatePlan.mockClear();
    auth.setActivePlanKey.mockClear();
    const builtin = { creatorUserId: null, audience: "FEMALE" };
    data.plans = [day("fb", "fk", "FBW Kobieta", "Trening B", 1, builtin), day("fa", "fk", "FBW Kobieta", "Trening A", 0, builtin), plan("own", "FBW 2 dni - Trening B")] as never;
    renderScreen();
    fireEvent.click(screen.getByRole("button", { name: /Gotowe/ }));
    const card = within(screen.getByTestId("program-fk"));
    expect(card.queryByRole("button", { name: /^(Rozpocznij|Zacznij trening)/ })).toBeNull();
    expect(card.queryByRole("button", { name: "Więcej" })).toBeNull();
    fireEvent.click(card.getByRole("button", { name: "Dodaj do moich planów" }));
    expect(screen.getByDisplayValue("FBW 2 dni (kopia)")).toBeTruthy();
    fireEvent.change(screen.getByDisplayValue("FBW 2 dni (kopia)"), { target: { value: "Mój FBW" } });
    fireEvent.click(screen.getByRole("button", { name: "Dodaj plan" }));
    await vi.waitFor(() => expect(data.duplicatePlan).toHaveBeenCalledTimes(2));
    const [[idA, nameA, groupA], [idB, nameB, groupB]] = data.duplicatePlan.mock.calls as unknown as [string, string, { programId: string; programName: string }][];
    expect([idA, nameA, idB, nameB]).toEqual(["fa", "Mój FBW - Trening A", "fb", "Mój FBW - Trening B"]);
    expect(groupA).toEqual(groupB);
    expect(groupA.programName).toBe("Mój FBW");
    // The first plan becomes the active one, so Start shows it.
    await vi.waitFor(() => expect(auth.setActivePlanKey).toHaveBeenCalledExactlyOnceWith(groupA.programId));
  });

  it("a copied plan does not replace the active one", async () => {
    data.duplicatePlan.mockClear();
    auth.setActivePlanKey.mockClear();
    auth.user = { ...auth.user, activePlanKey: "own" };
    data.plans = [plan("f", "FBW", { creatorUserId: null }), plan("own", "Mój")] as never;
    renderScreen();
    fireEvent.click(screen.getByRole("button", { name: /Gotowe/ }));
    fireEvent.click(screen.getByRole("button", { name: "Dodaj do moich planów" }));
    fireEvent.click(screen.getByRole("button", { name: "Dodaj plan" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(data.duplicatePlan).toHaveBeenCalledOnce();
    expect(auth.setActivePlanKey).not.toHaveBeenCalled();
    auth.user = { ...auth.user, activePlanKey: null };
  });
});

describe("PlansScreen: 'Licz do celu tygodnia' (ADR 125)", () => {
  afterEach(() => {
    cleanup();
    auth.user.activePlanKey = null;
  });
  const day = (id: string, dayName: string, dayOrder: number, over: Record<string, unknown> = {}) =>
    plan(id, `Split - ${dayName}`, { programId: "g", programName: "Split", dayName, dayOrder, ...over });

  it("the switch in '⋯' changes the whole plan with one write; the plan says 'poza celem' and the active one what it means", () => {
    data.updatePlan.mockClear();
    auth.user.activePlanKey = "g";
    data.plans = [day("a", "Góra", 0), day("b", "Dół", 1)] as never;
    const { unmount } = renderScreen();
    expect(screen.getByTestId("plan-meta-g").textContent).not.toContain("poza celem");
    fireEvent.click(screen.getByRole("button", { name: "Więcej" }));
    const goal = screen.getByRole("switch", { name: "Licz do celu tygodnia" });
    expect(goal.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(goal);
    expect(data.updatePlan.mock.calls).toEqual([["a", { outsideGoal: true }]]);
    unmount();

    data.plans = [day("a", "Góra", 0, { outsideGoal: true }), day("b", "Dół", 1, { outsideGoal: true })] as never;
    renderScreen();
    expect(screen.getByTestId("plan-meta-g").textContent).toContain("poza celem");
    fireEvent.click(screen.getByRole("button", { name: "Więcej" }));
    expect(screen.getByText("To Twój aktywny plan, a nowe treningi z niego nie zaliczą tygodnia.")).toBeTruthy();
  });

  it("a plan copied outside the goal does not become active by itself", async () => {
    data.duplicatePlan.mockClear();
    auth.setActivePlanKey.mockClear();
    data.plans = [plan("f", "Brzuch", { creatorUserId: null })] as never;
    renderScreen();
    fireEvent.click(screen.getByRole("button", { name: /Gotowe/ }));
    fireEvent.click(screen.getByRole("button", { name: "Dodaj do moich planów" }));
    fireEvent.click(screen.getByRole("switch", { name: "Licz do celu tygodnia" }));
    fireEvent.click(screen.getByRole("button", { name: "Dodaj plan" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(data.duplicatePlan).toHaveBeenCalledExactlyOnceWith("f", "Brzuch", undefined, true);
    expect(auth.setActivePlanKey).not.toHaveBeenCalled();
  });
});

describe("PlansScreen favourite and active plan (ADR 067)", () => {
  afterEach(() => {
    cleanup();
    auth.user.activePlanKey = null;
  });
  const day = (id: string, dayName: string, dayOrder: number, over: Record<string, unknown> = {}) =>
    plan(id, `Split - ${dayName}`, { programId: "g", programName: "Split", dayName, dayOrder, ...over });

  it("'⋯' of a plan with days favourites every day at once", async () => {
    data.favoritePlan.mockClear();
    data.unfavoritePlan.mockClear();
    data.plans = [day("a", "Góra", 0, { isFavorite: true }), day("b", "Dół", 1), plan("solo", "Push")] as never;
    renderScreen();
    expect(planNames()).toEqual(["Split", "Push"]); // favourite first
    openMenu();
    fireEvent.click(screen.getByRole("button", { name: "Usuń z ulubionych" }));
    await vi.waitFor(() => expect(data.unfavoritePlan.mock.calls).toEqual([["a"]]));
    cleanup();
    data.plans = [day("a", "Góra", 0), day("b", "Dół", 1)] as never;
    renderScreen();
    openMenu();
    fireEvent.click(screen.getByRole("button", { name: "Dodaj do ulubionych" }));
    await vi.waitFor(() => expect(data.favoritePlan.mock.calls).toEqual([["a"], ["b"]]));
  });

  it("'Ustaw jako aktywny' in Moje sets the plan's key; the active one has a label and 'Wyłącz jako aktywny' in '⋯'", () => {
    auth.setActivePlanKey.mockClear();
    data.plans = [day("a", "Góra", 0), plan("solo", "Push"), plan("b1", "Wbudowany", { creatorUserId: null })] as never;
    renderScreen();
    fireEvent.click(screen.getByRole("button", { name: /^Split/ }));
    fireEvent.click(screen.getByTestId("plan-active-g"));
    expect(auth.setActivePlanKey).toHaveBeenLastCalledWith("g");
    openMenu();
    expect(screen.queryByRole("button", { name: "Wyłącz jako aktywny" })).toBeNull();
    cleanup();
    auth.user.activePlanKey = "solo";
    renderScreen();
    expect(screen.queryByTestId("plan-active-solo")).toBeNull();
    expect(screen.getByTestId("plan-active-label-solo")).toBeTruthy();
    openMenu();
    fireEvent.click(screen.getByRole("button", { name: "Wyłącz jako aktywny" }));
    expect(auth.setActivePlanKey).toHaveBeenLastCalledWith(null);
    fireEvent.click(screen.getByRole("button", { name: /Gotowe/ }));
    expect(screen.queryByTestId("plan-active-b1")).toBeNull();
  });
});

describe("PlansScreen for an admin (ADR 058)", () => {
  it("each day of a built-in plan has its own '⋯' with edit, version and delete", () => {
    Object.assign(auth.user, { isAdmin: true });
    data.plans = [plan("fa", "FBW - A", { creatorUserId: null, programId: "f", programName: "FBW", dayName: "A", dayOrder: 0 })] as never;
    const onEditPlan = vi.fn();
    renderScreen({ onEditPlan });
    openMenu();
    expect(screen.getByRole("button", { name: "Utwórz nową wersję" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Usuń plan" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Edytuj plan" }));
    expect(onEditPlan).toHaveBeenCalledWith(expect.objectContaining({ id: "fa" }));
    Object.assign(auth.user, { isAdmin: false });
    cleanup();
  });
});
