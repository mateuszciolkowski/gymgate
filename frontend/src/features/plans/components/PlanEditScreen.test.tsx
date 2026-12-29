// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { showToast } from "@/utils/toast";
import { hasUnsavedForm } from "@/utils/leaveGuard";
import { PlanEditScreen } from "./PlanEditScreen";

const plan = (id: string, name: string, over: Record<string, unknown> = {}) => ({ id, name, shortName: null, creatorUserId: "u1", isPublic: false, isFavorite: false, items: [], createdAt: "", updatedAt: "", ...over });
const day = (id: string, dayName: string, dayOrder: number, over: Record<string, unknown> = {}) =>
  plan(id, `Split - ${dayName}`, { programId: "g", programName: "Split", dayName, dayOrder, ...over });

const data = vi.hoisted(() => ({
  plans: [] as unknown[],
  deletePlan: vi.fn<(id: string) => Promise<void>>(() => Promise.resolve()),
  createPlanVersion: vi.fn<(id: string) => Promise<void>>(() => Promise.resolve()),
  getPlanHistory: vi.fn<(id: string) => Promise<unknown[]>>(() => Promise.resolve([])),
  updatePlan: vi.fn<(id: string, data: object) => Promise<void>>(() => Promise.resolve()),
}));
vi.mock("@/contexts/data", () => ({ useData: () => data }));
vi.mock("@/utils/toast", () => ({ showToast: vi.fn(), showRetryToast: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
/** The day list's drop handler, captured from DndContext (jsdom has no layout to drag in). */
const drops = vi.hoisted(() => [] as ((e: { active: { id: string }; over: { id: string } | null }) => void)[]);
vi.mock("@dnd-kit/core", async (importOriginal) => {
  const real = await importOriginal<typeof import("@dnd-kit/core")>();
  const { createElement } = await import("react");
  return {
    ...real,
    DndContext: (props: Parameters<typeof real.DndContext>[0]) => {
      drops.push(props.onDragEnd as never);
      return createElement(real.DndContext, props);
    },
  };
});

const renderScreen = (props: Partial<Parameters<typeof PlanEditScreen>[0]> = {}) =>
  render(<PlanEditScreen programId="g" onBack={vi.fn()} onEditPlan={vi.fn()} onCreatePlan={vi.fn()} {...props} />);
const dayTitles = () => screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);

describe("PlanEditScreen (ADR 068)", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renames every day of the plan: new plan name and '<name> - <day>'", async () => {
    data.plans = [day("b", "Dół", 1), day("a", "Góra", 0), plan("other", "Push")];
    renderScreen();
    fireEvent.change(screen.getByDisplayValue("Split"), { target: { value: "  Mój split " } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));
    await vi.waitFor(() =>
      expect(data.updatePlan.mock.calls).toEqual([
        ["a", { name: "Mój split - Góra", programName: "Mój split" }],
        ["b", { name: "Mój split - Dół", programName: "Mój split" }],
      ]),
    );
  });

  it("edits a ready plan for an admin, without deleting it whole (ADR 132)", async () => {
    data.plans = [day("a", "Góra", 0, { creatorUserId: null }), plan("own", "Nowy split - Góra")];
    const onBack = vi.fn();
    renderScreen({ onBack });
    expect(onBack).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Usuń plan" })).toBeNull();
    fireEvent.change(screen.getByDisplayValue("Split"), { target: { value: "Nowy split" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));
    await vi.waitFor(() => expect(data.updatePlan.mock.calls).toEqual([["a", { name: "Nowy split - Góra", programName: "Nowy split" }]]));
  });

  it("shows why a name cannot be used and saves nothing", () => {
    data.plans = [day("a", "Góra", 0), plan("other", "Push - Góra")];
    renderScreen();
    const input = screen.getByDisplayValue("Split");
    fireEvent.change(input, { target: { value: "Pu" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));
    expect(screen.getByText("Nazwa planu musi mieć co najmniej 3 znaki")).toBeTruthy();
    fireEvent.change(input, { target: { value: "Push" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));
    expect(screen.getByText("Masz już plan o tej nazwie")).toBeTruthy();
    expect(document.activeElement).toBe(input);
    expect(data.updatePlan).not.toHaveBeenCalled();
  });

  it("'Zapisz zmiany' sits below the days and is on only for a changed name, which the leave guard then asks about", () => {
    data.plans = [day("a", "Góra", 0)];
    renderScreen();
    const save = screen.getByRole<HTMLButtonElement>("button", { name: "Zapisz zmiany" });
    expect(screen.getByRole("button", { name: "+ Dodaj dzień" }).compareDocumentPosition(save)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(save.disabled).toBe(true);
    expect(hasUnsavedForm()).toBe(false);
    const input = screen.getByDisplayValue("Split");
    fireEvent.change(input, { target: { value: "Mój split" } });
    expect(save.disabled).toBe(false);
    expect(hasUnsavedForm()).toBe(true);
    fireEvent.change(input, { target: { value: "Split" } });
    expect(save.disabled).toBe(true);
    expect(hasUnsavedForm()).toBe(false);
  });

  it("dropping a day saves the new order as dayOrder of the days that moved", async () => {
    data.plans = [day("a", "A", 0), day("b", "B", 1), day("c", "C", 2)];
    renderScreen();
    expect(screen.getAllByRole("button", { name: "Przeciągnij, aby zmienić kolejność" })).toHaveLength(3);
    act(() => drops.at(-1)!({ active: { id: "c" }, over: { id: "a" } }));
    expect(dayTitles()).toEqual(["C", "A", "B"]);
    await vi.waitFor(() => expect(data.updatePlan.mock.calls).toEqual([["c", { dayOrder: 0 }], ["a", { dayOrder: 1 }], ["b", { dayOrder: 2 }]]));
  });

  it("'Edytuj' on a day opens the form for it; '+ Dodaj dzień' opens it as a new day of the plan", () => {
    data.plans = [day("a", "Góra", 0), day("b", "Dół", 1)];
    const onEditPlan = vi.fn();
    const onCreatePlan = vi.fn();
    renderScreen({ onEditPlan, onCreatePlan });
    fireEvent.click(within(screen.getByTestId("plan-edit-day-b")).getByRole("button", { name: "Edytuj" }));
    expect(onEditPlan).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: "b" }));
    fireEvent.click(screen.getByRole("button", { name: "+ Dodaj dzień" }));
    expect(onCreatePlan).toHaveBeenCalledExactlyOnceWith({ programId: "g", programName: "Split" });
  });

  it("a new plan without days (ADR 070): the empty text, no auto-back, a local rename, '+ Dodaj dzień' with its id and name", () => {
    data.plans = [plan("other", "Push")];
    const onBack = vi.fn();
    const onCreatePlan = vi.fn();
    renderScreen({ programId: "new", draftName: "FBW", onBack, onCreatePlan });
    expect(onBack).not.toHaveBeenCalled();
    expect(screen.getByText("Plan nie ma jeszcze dni. Dodaj pierwszy dzień.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Zapisz zmiany" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Usuń plan" })).toBeNull();
    expect(screen.queryByTestId("plan-edit-version")).toBeNull();
    const input = screen.getByDisplayValue("FBW");
    fireEvent.change(input, { target: { value: "push" } });
    fireEvent.click(screen.getByRole("button", { name: "+ Dodaj dzień" }));
    expect(screen.getByText("Masz już plan o tej nazwie")).toBeTruthy();
    expect(onCreatePlan).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "FBW 2 " } });
    fireEvent.click(screen.getByRole("button", { name: "+ Dodaj dzień" }));
    expect(onCreatePlan).toHaveBeenCalledExactlyOnceWith({ programId: "new", programName: "FBW 2" });
    expect(data.updatePlan).not.toHaveBeenCalled();
  });

  it("'⋯' marks a day as extra and back (ADR 070); an extra day shows 'Dodatkowy'", async () => {
    data.plans = [day("a", "Góra", 0), day("c", "Ekstra", 1, { dayOptional: true })];
    renderScreen();
    expect(within(screen.getByTestId("plan-edit-day-c")).getByText("Dodatkowy")).toBeTruthy();
    expect(within(screen.getByTestId("plan-edit-day-a")).queryByText("Dodatkowy")).toBeNull();
    fireEvent.click(within(screen.getByTestId("plan-edit-day-a")).getByRole("button", { name: "Więcej" }));
    fireEvent.click(screen.getByRole("button", { name: "Oznacz jako dodatkowy" }));
    fireEvent.click(within(screen.getByTestId("plan-edit-day-c")).getByRole("button", { name: "Więcej" }));
    fireEvent.click(screen.getByRole("button", { name: "Oznacz jako zwykły" }));
    await vi.waitFor(() => expect(data.updatePlan.mock.calls).toEqual([["a", { dayOptional: true }], ["c", { dayOptional: false }]]));
  });

  it("'Usuń plan' asks first, then deletes every day", async () => {
    data.plans = [day("a", "Góra", 0), day("b", "Dół", 1), plan("other", "Push")];
    renderScreen();
    fireEvent.click(screen.getByRole("button", { name: "Usuń plan" }));
    expect(screen.getByText("Usunąć plan „Split” ze wszystkimi dniami?")).toBeTruthy();
    expect(data.deletePlan).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: "Usuń plan" }).at(-1)!);
    await vi.waitFor(() => expect(data.deletePlan.mock.calls).toEqual([["a"], ["b"]]));
  });

  it("'Usuń dzień' in a day's menu hides it with undo; a plan without days goes back", () => {
    vi.useFakeTimers();
    data.plans = [day("a", "Góra", 0), day("b", "Dół", 1)];
    renderScreen();
    fireEvent.click(within(screen.getByTestId("plan-edit-day-a")).getByRole("button", { name: "Więcej" }));
    fireEvent.click(screen.getByRole("button", { name: "Usuń dzień" }));
    expect(dayTitles()).toEqual(["Dół"]);
    act(() => void vi.advanceTimersByTime(6000));
    expect(data.deletePlan).toHaveBeenCalledExactlyOnceWith("a");
    vi.useRealTimers();
    cleanup();

    data.plans = [plan("other", "Push")];
    const onBack = vi.fn();
    renderScreen({ onBack });
    expect(onBack).toHaveBeenCalled();
  });

  describe("plan versions (ADR 069)", () => {
    const ex = (exerciseId: string) => ({ exerciseId, name: exerciseId.toUpperCase() });
    const ver = (version: number, ids: string[], over: Record<string, unknown> = {}) => ({ version, exercises: ids.map(ex), isCurrent: false, workouts: [], ...over });

    it("shows the plan's version; a day row shows none", () => {
      data.plans = [day("a", "Góra", 0, { currentVersion: 3 }), day("b", "Dół", 1, { currentVersion: 2 })];
      renderScreen();
      expect(screen.getByTestId("plan-edit-version").textContent).toBe("Wersja 3");
      expect(within(screen.getByTestId("plan-edit-day-a")).queryByText(/Wersja/)).toBeNull();
    });

    it("'Utwórz nową wersję planu' asks first, then raises every day to the next version, one step at a time", async () => {
      data.plans = [day("a", "Góra", 0, { currentVersion: 3 }), day("b", "Dół", 1, { currentVersion: 1 })];
      renderScreen();
      fireEvent.click(screen.getByRole("button", { name: "Utwórz nową wersję planu" }));
      expect(screen.getByText("Nowa wersja zacznie się bez historii treningów. Poprzednie wersje zostaną w historii.")).toBeTruthy();
      expect(data.createPlanVersion).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Utwórz nową wersję" }));
      await vi.waitFor(() => expect(data.createPlanVersion.mock.calls).toEqual([["a"], ["b"], ["b"], ["b"]]));
      await vi.waitFor(() => expect(showToast).toHaveBeenCalledWith("Utworzono wersję 4"));
    });

    it("the day menu has no version of its own", () => {
      data.plans = [day("a", "Góra", 0)];
      renderScreen();
      fireEvent.click(within(screen.getByTestId("plan-edit-day-a")).getByRole("button", { name: "Więcej" }));
      expect(screen.queryByRole("button", { name: "Utwórz nową wersję" })).toBeNull();
      expect(screen.getByRole("button", { name: "Historia dnia" })).toBeTruthy();
    });

    it("'Wersje planu' lists the versions newest first; a version shows each day's exercises and the change", async () => {
      data.plans = [day("a", "Góra", 0, { currentVersion: 2 }), day("b", "Dół", 1, { currentVersion: 2 })];
      data.getPlanHistory.mockImplementation((id) =>
        Promise.resolve(id === "a" ? [ver(2, ["y", "x", "z"], { isCurrent: true }), ver(1, ["x", "y", "w"])] : [ver(2, ["q"], { isCurrent: true })]),
      );
      renderScreen();
      fireEvent.click(screen.getByRole("button", { name: "Wersje planu" }));
      expect(screen.getByText("Wczytywanie…")).toBeTruthy();
      const v2 = await screen.findByRole("button", { name: /Wersja 2/ });
      expect(v2.textContent).toContain("Bieżąca");
      expect(screen.getAllByRole("button", { name: /^Wersja \d/ }).map((b) => b.textContent?.slice(0, 8))).toEqual(["Wersja 2", "Wersja 1"]);
      expect(data.getPlanHistory.mock.calls).toEqual([["a"], ["b"]]);
      fireEvent.click(v2);
      const a = screen.getByTestId("program-version-2-day-a");
      expect(within(a).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Y", "X", "Z", "+ Z", "− W", "Zmieniona kolejność"]);
      expect(within(screen.getByTestId("program-version-2-day-b")).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Q"]);
      fireEvent.click(screen.getByRole("button", { name: /Wersja 1/ }));
      expect(within(screen.getByTestId("program-version-1-day-b")).getByText("Brak tego dnia w tej wersji")).toBeTruthy();
    });

    it("'Wersje planu' shows the error when the history cannot be loaded", async () => {
      data.plans = [day("a", "Góra", 0)];
      data.getPlanHistory.mockImplementation(() => Promise.reject(new Error("Nie udało się pobrać historii planu")));
      renderScreen();
      fireEvent.click(screen.getByRole("button", { name: "Wersje planu" }));
      expect(await screen.findByText("Nie udało się pobrać historii planu")).toBeTruthy();
    });

    it("'Historia dnia' shows the changes inside the day's current version, newest first, or that there were none", async () => {
      data.plans = [day("a", "Góra", 0, { currentVersion: 2 })];
      const edits = [
        { at: "2026-12-01T10:00:00Z", exercises: [ex("x"), ex("y")] },
        { at: "2026-12-05T10:00:00Z", exercises: [ex("x"), ex("y"), ex("z")] },
        { at: "2026-12-09T10:00:00Z", exercises: [ex("y"), ex("x")] },
      ];
      data.getPlanHistory.mockImplementation(() => Promise.resolve([ver(2, ["y", "x"], { isCurrent: true, edits }), ver(1, ["x"], { edits: [] })]));
      renderScreen();
      fireEvent.click(within(screen.getByTestId("plan-edit-day-a")).getByRole("button", { name: "Więcej" }));
      fireEvent.click(screen.getByRole("button", { name: "Historia dnia" }));
      expect(screen.getByText("Historia dnia: Góra (wersja 2)")).toBeTruthy();
      await screen.findByText("9 gru 2026");
      expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["− Z", "Zmieniona kolejność", "+ Z"]);
      expect(screen.getByText("5 gru 2026")).toBeTruthy();
      cleanup();

      data.getPlanHistory.mockImplementation(() => Promise.resolve([ver(2, ["x"], { isCurrent: true, edits: [] })]));
      renderScreen();
      fireEvent.click(within(screen.getByTestId("plan-edit-day-a")).getByRole("button", { name: "Więcej" }));
      fireEvent.click(screen.getByRole("button", { name: "Historia dnia" }));
      expect(await screen.findByText("Brak zmian w tej wersji")).toBeTruthy();
    });
  });
});
