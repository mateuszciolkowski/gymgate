// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { hasUnsavedForm } from "@/utils/leaveGuard";
import type { WorkoutPlan } from "@/types";
import { TodayPlan } from "@/features/workouts/components/TodayPlan";
import { PlanChangedError } from "@/utils/planChanged";
import { PlanWorkspace } from "./PlanWorkspace";

const item = (id: string, name: string, part: string) => ({ exerciseId: id, exercise: { id, name, muscleGroups: [part] }, alternatives: [], supersetGroup: null });
const day = (n: number, items: unknown[]) =>
  ({ id: `d${n}`, name: `Split - Dzień ${n}`, programId: "p", programName: "Split", dayName: `Dzień ${n}`, dayOrder: n - 1, creatorUserId: "u", isPublic: false, isFavorite: false, currentVersion: 1, items, createdAt: "", updatedAt: "" }) as unknown as WorkoutPlan;

const data = vi.hoisted(() => ({
  createPlan: vi.fn((d: Record<string, unknown>) => Promise.resolve({ id: `made-${String(d.dayName)}`, currentVersion: 1 })),
  updatePlan: vi.fn<(id: string, d: Record<string, unknown>, base?: unknown) => Promise<void>>(() => Promise.resolve()),
  deletePlan: vi.fn(() => Promise.resolve()),
  createPlanVersion: vi.fn(() => Promise.resolve({})),
  createExercise: vi.fn(),
  getPlanHistory: vi.fn(() => Promise.resolve([])),
  plans: [] as unknown[],
  stats: [],
  workouts: [],
  exercises: [
    { id: "bench", name: "Wyciskanie", muscleGroups: ["CHEST"], creatorUserId: null },
    { id: "row", name: "Wiosłowanie", muscleGroups: ["BACK"], creatorUserId: null },
    { id: "calf", name: "Wspięcia", muscleGroups: ["CALVES"], creatorUserId: null },
  ],
}));
vi.mock("@/contexts/data", () => ({ useData: () => data }));
const auth = vi.hoisted(() => ({ user: { id: "u", isAdmin: false } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("@/features/exercises", () => ({
  ExerciseSelectionModal: () => null,
  AddExerciseScreen: ({ onBack }: { onBack: () => void }) => <button onClick={onBack}>Wróć do planu</button>,
  ExerciseList: ({ onSelectExercise, library }: { onSelectExercise: (id: string) => void; library: { muscles: string[]; note: (id: string) => string | undefined } }) => (
    <div>
      <p data-testid="filter">{library.muscles.join()}</p>
      <button onClick={() => onSelectExercise("calf")}>Dodaj wspięcia</button>
      <p data-testid="row-note">{library.note("row")}</p>
    </div>
  ),
}));

const save = () => screen.getByRole<HTMLButtonElement>("button", { name: /^Zapisz/ });
const openDay = (name: string) => fireEvent.click(within(screen.getByRole("navigation", { name: "Dni planu" })).getByText(name));
const rows = () => within(screen.getByTestId("workspace-items")).queryAllByLabelText("Usuń ćwiczenie z planu").length;

describe("PlanWorkspace (ADR 095)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    data.plans = [day(1, [item("bench", "Wyciskanie", "CHEST")]), day(2, [item("row", "Wiosłowanie", "BACK")])];
  });
  afterEach(cleanup);
  const open = () => render(<PlanWorkspace target={{ programId: "p" }} onBack={vi.fn()} />);

  describe("a day changed elsewhere meanwhile (ADR 182)", () => {
    const coachs = { ...day(1, [item("row", "Wiosłowanie", "BACK")]), updatedAt: "later" } as WorkoutPlan;
    const conflict = async () => {
      const [first] = data.plans;
      const { rerender } = open();
      fireEvent.click(screen.getByText("Dodaj wspięcia"));
      data.updatePlan.mockImplementationOnce(() => {
        data.plans = [coachs, data.plans[1]];
        return Promise.reject(new PlanChangedError(coachs));
      });
      fireEvent.click(save());
      expect(await screen.findByText("Plan się zmienił")).toBeTruthy();
      expect(data.updatePlan.mock.calls[0]![2]).toBe(first);
      rerender(<PlanWorkspace target={{ programId: "p" }} onBack={vi.fn()} />);
    };

    it("'Wczytaj nową wersję' drops the edit of that day", async () => {
      await conflict();
      fireEvent.click(screen.getByText("Wczytaj nową wersję"));
      expect(rows()).toBe(1);
      expect(save().disabled).toBe(true);
    });

    it("'Zapisz moją' saves the edit over the new version", async () => {
      await conflict();
      fireEvent.click(screen.getByText("Zapisz moją"));
      await waitFor(() => expect(data.updatePlan).toHaveBeenCalledTimes(2));
      expect(data.updatePlan.mock.calls[1]).toEqual(["d1", expect.objectContaining({ exerciseIds: ["bench", "calf"] }), coachs]);
    });
  });

  it("keeps the changes of every day and saves the changed days with one button", async () => {
    open();
    expect(save().disabled).toBe(true);
    fireEvent.click(screen.getByText("Dodaj wspięcia"));
    openDay("Dzień 2");
    fireEvent.click(screen.getByText("Dodaj wspięcia"));
    openDay("Dzień 1");
    expect(rows()).toBe(2);
    expect(hasUnsavedForm()).toBe(true);
    fireEvent.click(save());
    await waitFor(() => expect(data.updatePlan).toHaveBeenCalledTimes(2));
    expect(data.updatePlan.mock.calls.map(([id, d]) => [id, d.exerciseIds])).toEqual([["d1", ["bench", "calf"]], ["d2", ["row", "calf"]]]);
    expect(data.updatePlan.mock.calls[0]![1]).toMatchObject({ name: "Split - Dzień 1", programId: "p" });
  });

  it("a ready plan keeps its name and stays ready, a new day too (ADR 132)", async () => {
    auth.user = { id: "u", isAdmin: true };
    data.plans = data.plans.map((p) => ({ ...(p as object), creatorUserId: null, audience: "FEMALE" }));
    open();
    expect(screen.queryByText("Globalny plan treningowy")).toBeNull();
    fireEvent.click(screen.getByText("Dodaj wspięcia"));
    fireEvent.click(screen.getByText("+ Dodaj dzień"));
    fireEvent.click(screen.getByText("Dodaj wspięcia"));
    fireEvent.click(save());
    await waitFor(() => expect(data.createPlan).toHaveBeenCalledOnce());
    expect(data.updatePlan.mock.calls.map(([, d]) => d)).toEqual([expect.objectContaining({ name: "Split - Dzień 1", isGlobal: true })]);
    expect(data.createPlan.mock.calls[0]![0]).toMatchObject({ programId: "p", isGlobal: true, audience: "FEMALE" });
    auth.user = { id: "u", isAdmin: false };
  });

  it("renames the plan on every day, also the unchanged ones", async () => {
    open();
    fireEvent.change(screen.getByDisplayValue("Split"), { target: { value: "Góra dół" } });
    fireEvent.click(save());
    await waitFor(() => expect(data.updatePlan).toHaveBeenCalledTimes(2));
    expect(data.updatePlan.mock.calls[1]).toEqual(["d2", { name: "Góra dół - Dzień 2", programName: "Góra dół" }]);
  });

  it("shows the day that stops the save and saves nothing", () => {
    open();
    fireEvent.click(screen.getByText("+ Dodaj dzień"));
    openDay("Dzień 1");
    fireEvent.click(save());
    expect(screen.getByRole("alert").textContent).toBe("Dzień 3: Dodaj co najmniej 1 ćwiczenie");
    expect(screen.getByDisplayValue("Dzień 3")).toBeTruthy();
    expect(data.createPlan).not.toHaveBeenCalled();
  });

  it("does not create a day twice when the save is repeated after a failure", async () => {
    open();
    for (const n of [3, 4]) {
      fireEvent.click(screen.getByText("+ Dodaj dzień"));
      expect(screen.getByDisplayValue(`Dzień ${n}`)).toBeTruthy();
      fireEvent.click(screen.getByText("Dodaj wspięcia"));
    }
    data.createPlan.mockImplementationOnce((d) => Promise.resolve({ id: `made-${String(d.dayName)}`, currentVersion: 1 })).mockRejectedValueOnce(new Error("Brak sieci"));
    fireEvent.click(save());
    await screen.findByText("Brak sieci");
    fireEvent.click(save());
    await waitFor(() => expect(data.createPlan).toHaveBeenCalledTimes(3));
    expect(data.createPlan.mock.calls.map(([d]) => d.dayName)).toEqual(["Dzień 3", "Dzień 4", "Dzień 4"]);
  });

  it("shows the same time of a day as Start, a superset included (#612)", () => {
    const pair = (id: string, name: string, part: string) => ({ ...item(id, name, part), supersetGroup: "s" });
    // 3 x 2 min and a pair of 3 rounds x (2 min + 45 s): 14 min.
    const plan = day(1, [pair("bench", "Wyciskanie", "CHEST"), pair("row", "Wiosłowanie", "BACK"), item("calf", "Wspięcia", "CALVES")]);
    data.plans = [plan];
    open();
    expect(screen.getByTestId("workspace-day-d1").textContent).toContain("9 serii · ok. 15 min");
    cleanup();
    render(<TodayPlan group={{ key: "p", programId: "p", name: "Split", days: [plan] }} workouts={[]} exercises={data.exercises as never} onStart={vi.fn()} />);
    expect(screen.getByTestId("today-plan").textContent).toMatch(/3\sćwiczenia · ok\.\s15\smin/);
  });

  it("counts sets per part, filters the library by a part and says where an exercise already is", () => {
    open();
    const panel = screen.getByTestId("plan-volume");
    expect(within(panel).getByRole("button", { name: /^Łydki: 0 serii, brak/ })).toBeTruthy();
    fireEvent.click(screen.getByText("Dodaj wspięcia"));
    fireEvent.click(within(panel).getByRole("button", { name: /^Łydki: 3 serii, 1 dzień/ }));
    expect(screen.getByTestId("filter").textContent).not.toBe("");
    expect(screen.getByTestId("row-note").textContent).toBe("W planie: Dzień 2");
  });

  it("keeps the unsaved plan while a new exercise is made", () => {
    open();
    fireEvent.click(screen.getByText("Dodaj wspięcia"));
    fireEvent.click(screen.getByText("+ Nowe ćwiczenie"));
    fireEvent.click(screen.getByText("Wróć do planu"));
    expect(rows()).toBe(2);
  });

  it("opens a new plan with an empty day that is not a change yet", () => {
    data.plans = [];
    render(<PlanWorkspace target={{ programId: "x" }} draftName="Nowy" onBack={vi.fn()} />);
    expect(screen.getByDisplayValue("Dzień 1")).toBeTruthy();
    expect(save().disabled).toBe(true);
    expect(hasUnsavedForm()).toBe(false);
  });

  it("leaves when the plan is gone", () => {
    data.plans = [];
    const onBack = vi.fn();
    render(<PlanWorkspace target={{ programId: "p" }} onBack={onBack} />);
    expect(onBack).toHaveBeenCalled();
  });
});
