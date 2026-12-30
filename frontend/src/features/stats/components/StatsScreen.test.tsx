// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { changeGoal, type GoalPeriod } from "@/utils/weeklyStreak";
import { StatsScreen } from "./StatsScreen";

let workouts: Array<{ id: string; status: string; workoutDate: string; createdAt: string; items: never[] }> = [];
const w = (id: string, workoutDate: string, status = "COMPLETED") => ({ id, status, workoutDate, createdAt: workoutDate, items: [] });

let stats: object[] = [];
let weeklyGoals: GoalPeriod[] | null = null;
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { weeklyGoals } }) }));
vi.mock("@/contexts/data", () => ({
  useStatsData: () => ({
    exercises: [],
    stats,
    overview: { workoutsLastMonth: 4, workoutsLastYear: 20, totalSets: 100 },
    workouts,
  }),
}));

// Wednesday 2026-05-13 (local noon, so the device time zone does not matter).
const NOW = new Date(2026, 4, 13, 12, 0, 0);
const at = (day: number, month = 4) => new Date(2026, month, day, 12, 0, 0).toISOString();

const newWorkout = vi.fn();

describe("StatsScreen streak tile", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    weeklyGoals = null;
    localStorage.clear();
  });

  it("shows the streak with the Polish plural and a done hint when this week counts", () => {
    workouts = [w("a", at(12)), w("b", at(6)), w("c", at(1)), w("d", at(11), "DRAFT")];
    render(<StatsScreen onOpenExerciseDetails={() => {}} onNewWorkout={newWorkout} />);
    const tile = screen.getByTestId("stat-card-Seria");
    expect(within(tile).getByText("3")).toBeTruthy();
    expect(within(tile).getByText("tygodnie z rzędu")).toBeTruthy();
    expect(within(tile).getByText("Ten tydzień zaliczony")).toBeTruthy();
  });

  it("opens the weeks with the workouts done in each (#257)", () => {
    localStorage.setItem("gymgate-weekly-goal", "2");
    workouts = [w("a", at(12)), w("b", at(11)), w("c", at(1))];
    render(<StatsScreen onOpenExerciseDetails={() => {}} onNewWorkout={newWorkout} />);
    fireEvent.click(screen.getByTestId("stat-card-Seria"));
    const rows = within(screen.getByRole("dialog")).getAllByRole("listitem").map((r) => r.textContent);
    expect(rows).toEqual(["11-17 maj · ten tydzień2 z 2, cel osiągnięty", "04-10 maj0 z 2", "127 kwi do 3 maj1 z 2"]);
  });

  it("judges each week by the goal it had (ADR 021)", () => {
    workouts = [w("a", at(12)), w("b", at(5)), w("c", at(28, 3))];
    weeklyGoals = changeGoal([{ week: 0, goal: 1 }], 2, new Date()); // this week, on 13 May
    render(<StatsScreen onOpenExerciseDetails={() => {}} onNewWorkout={newWorkout} />);
    const tile = screen.getByTestId("stat-card-Seria");
    expect(within(tile).getByText("2")).toBeTruthy();
    expect(within(tile).getByText("Utrzymaj serię: 1 z 2 w tym tygodniu")).toBeTruthy();
    fireEvent.click(tile);
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText("Cel osiągnięty: 2 z 3 tyg.")).toBeTruthy();
    expect(dialog.getByText("Od tego tygodnia cel: 2 treningi")).toBeTruthy();
  });

  it("asks to keep the streak when only last week counts", () => {
    workouts = [w("a", at(6)), w("b", at(28, 3))];
    render(<StatsScreen onOpenExerciseDetails={() => {}} onNewWorkout={newWorkout} />);
    const tile = screen.getByTestId("stat-card-Seria");
    expect(within(tile).getByText("2")).toBeTruthy();
    expect(within(tile).getByText("Zrób trening w tym tygodniu, żeby utrzymać serię")).toBeTruthy();
  });

  it("shows 0 and the starting hint without recent workouts; singular for one week", () => {
    workouts = [w("a", at(1, 2))];
    const { unmount } = render(<StatsScreen onOpenExerciseDetails={() => {}} onNewWorkout={newWorkout} />);
    let tile = screen.getByTestId("stat-card-Seria");
    expect(within(tile).getByText("0")).toBeTruthy();
    expect(within(tile).getByText("tygodni z rzędu")).toBeTruthy();
    expect(within(tile).getByText("Zrób trening, żeby zacząć serię")).toBeTruthy();
    unmount();
    workouts = [w("a", at(12))];
    render(<StatsScreen onOpenExerciseDetails={() => {}} onNewWorkout={newWorkout} />);
    tile = screen.getByTestId("stat-card-Seria");
    expect(within(tile).getByText("tydzień z rzędu")).toBeTruthy();
  });

  it("uses the weekly goal from the device: a week counts only with enough workouts (#222)", () => {
    localStorage.setItem("gymgate-weekly-goal", "2");
    workouts = [w("a", at(12)), w("b", at(5)), w("c", at(7)), w("d", at(28, 3))];
    render(<StatsScreen onOpenExerciseDetails={() => {}} onNewWorkout={newWorkout} />);
    const tile = screen.getByTestId("stat-card-Seria");
    expect(within(tile).getByText("1")).toBeTruthy();
    expect(within(tile).getByText("Utrzymaj serię: 1 z 2 w tym tygodniu")).toBeTruthy();
  });
});

describe("StatsScreen entry 'Ciężary na siłowniach' (#401)", () => {
  afterEach(cleanup);

  it("is a quiet row at the bottom that says what it holds and opens the screen", () => {
    workouts = [];
    const open = vi.fn();
    render(<StatsScreen onOpenExerciseDetails={() => {}} onNewWorkout={newWorkout} onOpenGymWeights={open} />);
    const entry = screen.getByTestId("open-gym-weights");
    expect(entry.textContent).toBe("Ciężary na siłowniachOstatnie ciężary na każdej siłowni i maszynie›");
    expect(entry.classList.contains("gg-card")).toBe(false);
    // Before the first workout the week to fill stands above it (ADR 141).
    fireEvent.click(screen.getByRole("button", { name: "Zacznij pierwszy trening" }));
    expect(newWorkout).toHaveBeenCalledOnce();
    const list = screen.getByTestId("first-week");
    expect(list.compareDocumentPosition(entry) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(entry);
    expect(open).toHaveBeenCalled();
  });
});

describe("StatsScreen records", () => {
  afterEach(() => {
    cleanup();
    stats = [];
  });

  it("shows repetitions instead of 0 kg for an exercise without load; the tiles say what they count", () => {
    const sets = (...reps: number[]) => reps.map((repetitions, i) => ({ setNumber: i + 1, weight: "0", repetitions }));
    const done = (id: string, date: string, reps: number[]) => ({ ...w(id, date), items: [{ exerciseId: "pull", sets: sets(...reps) }] });
    workouts = [done("b", at(12), [7, 6]), done("a", at(5), [8, 11])] as never;
    stats = [
      { id: "s1", exerciseId: "bench", maxWeight: "92.5", maxWeightReps: 5, exercise: { name: "Wyciskanie" } },
      { id: "s2", exerciseId: "pull", maxWeight: "0", maxWeightReps: 8, exercise: { name: "Podciąganie" } },
    ];
    render(<StatsScreen onOpenExerciseDetails={() => {}} onNewWorkout={newWorkout} />);
    const row = (name: string) => screen.getByText(name).closest("button")!.textContent;
    expect(row("Wyciskanie")).toContain("92,5 kg");
    expect(row("Podciąganie")).toContain("11 powt.");
    fireEvent.click(screen.getByRole("button", { name: "Aktualne" }));
    expect(row("Podciąganie")).toContain("7 powt.");
    expect(screen.getByTestId("stat-card-Ostatni miesiąc")).toBeTruthy();
    expect(screen.getByTestId("stat-card-Ostatni rok")).toBeTruthy();
  });
});
