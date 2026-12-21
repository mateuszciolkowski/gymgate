// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { PlanEditScreen } from "./PlanEditScreen";

const plan = (id: string, name: string, over: Record<string, unknown> = {}) => ({ id, name, shortName: null, creatorUserId: "u1", isPublic: false, isFavorite: false, items: [], createdAt: "", updatedAt: "", ...over });
const day = (id: string, dayName: string, dayOrder: number, over: Record<string, unknown> = {}) =>
  plan(id, `Split - ${dayName}`, { programId: "g", programName: "Split", dayName, dayOrder, ...over });

const data = vi.hoisted(() => ({
  plans: [] as unknown[],
  deletePlan: vi.fn<(id: string) => Promise<void>>(() => Promise.resolve()),
  createPlanVersion: vi.fn(() => Promise.resolve()),
  updatePlan: vi.fn<(id: string, data: object) => Promise<void>>(() => Promise.resolve()),
}));
vi.mock("@/contexts/data", () => ({ useData: () => data }));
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
    fireEvent.click(screen.getByRole("button", { name: "Zapisz nazwę" }));
    await vi.waitFor(() =>
      expect(data.updatePlan.mock.calls).toEqual([
        ["a", { name: "Mój split - Góra", programName: "Mój split" }],
        ["b", { name: "Mój split - Dół", programName: "Mój split" }],
      ]),
    );
  });

  it("shows why a name cannot be used and saves nothing", () => {
    data.plans = [day("a", "Góra", 0), plan("other", "Push - Góra")];
    renderScreen();
    const input = screen.getByDisplayValue("Split");
    fireEvent.change(input, { target: { value: "Pu" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz nazwę" }));
    expect(screen.getByText("Nazwa planu musi mieć co najmniej 3 znaki")).toBeTruthy();
    fireEvent.change(input, { target: { value: "Push" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz nazwę" }));
    expect(screen.getByText("Masz już plan o tej nazwie")).toBeTruthy();
    expect(data.updatePlan).not.toHaveBeenCalled();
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
    expect(onCreatePlan).toHaveBeenCalledExactlyOnceWith("Split");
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
});
