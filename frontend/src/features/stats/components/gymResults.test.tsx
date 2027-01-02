// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { StatsExerciseDetailScreen } from "./StatsExerciseDetailScreen";
import { GymWeightsScreen } from "./GymWeightsScreen";
import { ExercisesScreen } from "@/features/exercises/components/ExercisesScreen";

const set = (weight: string, repetitions: number, setNumber = 1) => ({ weight, repetitions, setNumber });
const workout = (id: string, date: string, gymId: string | null, items: Array<{ exerciseId: string; gymMachineId?: string | null; sets: ReturnType<typeof set>[] }>) => ({
  id, status: "COMPLETED", gymId, workoutDate: `${date}T12:00:00.000Z`, createdAt: `${date}T12:00:00.000Z`,
  items: items.map((i, n) => ({ orderInWorkout: n + 1, ...i })),
});
const world = vi.hoisted(() => ({ workouts: [] as unknown[], gyms: [] as Array<{ id: string; name: string }>, machines: [] as Array<{ id: string; gymId: string; name: string }>, defaultGymId: null as string | null }));
const exercises = [
  { id: "squat", name: "Przysiad", muscleGroups: ["QUADS"], photos: [], equipment: "FREE_WEIGHT" },
  { id: "cable", name: "Wyciąg", muscleGroups: ["BACK"], photos: [], equipment: "CABLE" },
  { id: "pu", name: "Podciąganie", muscleGroups: ["BACK"], photos: [], equipment: "BODYWEIGHT" },
];
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1", isAdmin: false, defaultGymId: world.defaultGymId } }) }));
vi.mock("@/utils/gyms", () => ({ useGyms: () => world.gyms }));
vi.mock("@/utils/gymMachines", () => ({ useGymMachines: () => world.machines }));
vi.mock("@/contexts/data", () => ({
  useData: () => ({ workouts: world.workouts, exercises, stats: [], isLoading: false }),
  useStatsData: () => ({ stats: [], getExerciseProgression: () => Promise.resolve({ points: [] }) }),
}));

const setup = (rows: unknown[]) => {
  world.workouts = rows;
  world.gyms = [{ id: "g1", name: "Dom" }, { id: "g2", name: "Fitness Klub" }];
  world.machines = [{ id: "m1", gymId: "g1", name: "Wyciąg 1" }, { id: "m2", gymId: "g1", name: "Wyciąg 2" }];
  world.defaultGymId = "g1";
};
afterEach(() => {
  cleanup();
  world.workouts = [];
  world.gyms = [];
  world.machines = [];
});

const twoGyms = () => [
  workout("a", "2026-03-01", "g1", [{ exerciseId: "squat", sets: [set("100", 5), set("80", 8, 2)] }]),
  workout("b", "2026-03-08", "g2", [{ exerciseId: "squat", sets: [set("60", 10)] }]),
  workout("c", "2026-03-15", "g1", [{ exerciseId: "squat", sets: [set("110", 3)] }]),
];
const tile = (label: string) => screen.getByText(label).nextElementSibling?.textContent;

describe("gym filter on the exercise screen (#304)", () => {
  it("one gym: no filter, but 'Na siłowniach' still lists it (#351)", () => {
    setup([workout("a", "2026-03-01", "g1", [{ exerciseId: "squat", sets: [set("100", 5)] }])]);
    render(<StatsExerciseDetailScreen exerciseId="squat" onBack={() => {}} />);
    expect(screen.queryByTestId("gym-filter")).toBeNull();
    const card = screen.getByTestId("gym-result-g:g1");
    expect(card.textContent).toBe("DomOstatnio: 100 kg × 5 · 1 mar 2026Najlepsza seria: 100 kg × 5 · 1 mar 2026");
  });

  it("one dropdown button shows the current gym; opening lists 'Wszystkie siłownie' + each gym; a gym narrows records, history and the sets list", () => {
    setup(twoGyms());
    render(<StatsExerciseDetailScreen exerciseId="squat" onBack={() => {}} />);
    const button = screen.getByTestId("gym-filter");
    expect(button.tagName).toBe("BUTTON");
    expect(button.textContent).toContain("Wszystkie");
    expect(button.getAttribute("aria-label")).toBe("Siłownia: Wszystkie siłownie");
    // #381: same row as the section tabs, with a chevron showing it opens downward
    expect(button.closest('[data-testid="exercise-tabs-row"]')).toBe(screen.getByRole("tablist").parentElement);
    expect(screen.getByTestId("gym-filter-chevron")).toBeTruthy();
    // #400: a narrow strip of its own with the tab bar's classes, so every theme gives it the tabs' height and look
    expect(button.classList.contains("gg-tab")).toBe(true);
    expect(button.classList.contains("min-h-9")).toBe(true);
    expect(button.parentElement!.classList.contains("gg-tabs")).toBe(true);
    expect(button.parentElement!.className).toContain("sm:max-w-[96px]");
    // On a phone the tabs take the whole row and keep their whole names; the filter stands under them.
    expect(screen.getByRole("tablist").className).toContain("basis-full sm:basis-0");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    const options = within(screen.getByRole("listbox")).getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["Wszystkie siłownie", "Dom", "Fitness Klub"]);
    expect(screen.getByTestId("gym-filter-all").getAttribute("aria-selected")).toBe("true");
    expect(tile("Maks. ciężar")).toBe("110 kg");
    expect(tile("Treningi")).toBe("3");
    expect(screen.getByRole("region", { name: "Historia" }).textContent).toContain("110 kg × 3");
    fireEvent.click(screen.getByTestId("gym-filter-g2"));
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(button.textContent).toContain("Fitness Klub");
    expect(tile("Maks. ciężar")).toBe("60 kg");
    expect(tile("Treningi")).toBe("1");
    expect(tile("Ostatnio")).toBe("60 kg × 10");
    const history = screen.getByRole("region", { name: "Historia" });
    expect(history.textContent).toContain("60 kg × 10");
    expect(history.textContent).not.toContain("110 kg × 3");
    fireEvent.click(button);
    expect(screen.getByTestId("gym-filter-g2").getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByTestId("gym-filter-g1"));
    expect(tile("Maks. ciężar")).toBe("110 kg");
    expect(tile("Treningi")).toBe("2");
    fireEvent.click(button);
    fireEvent.click(screen.getByTestId("gym-filter-all"));
    expect(tile("Treningi")).toBe("3");
    expect(button.textContent).toContain("Wszystkie");
    expect(button.getAttribute("aria-label")).toBe("Siłownia: Wszystkie siłownie");
    // #381: same row as the section tabs, with a chevron showing it opens downward
    expect(button.closest('[data-testid="exercise-tabs-row"]')).toBe(screen.getByRole("tablist").parentElement);
    expect(screen.getByTestId("gym-filter-chevron")).toBeTruthy();
  });

  it("the list closes on Escape and on a tap outside", () => {
    setup(twoGyms());
    render(<StatsExerciseDetailScreen exerciseId="squat" onBack={() => {}} />);
    fireEvent.click(screen.getByTestId("gym-filter"));
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.click(screen.getByTestId("gym-filter"));
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("'Na siłowniach' ignores the filter and shows each gym with last and best set", () => {
    setup(twoGyms());
    render(<StatsExerciseDetailScreen exerciseId="squat" onBack={() => {}} />);
    fireEvent.click(screen.getByTestId("gym-filter"));
    fireEvent.click(screen.getByTestId("gym-filter-g2"));
    const section = screen.getByTestId("exercise-gym-results");
    expect(section.querySelectorAll("[data-testid^='gym-result-']")).toHaveLength(2);
    expect(screen.getByTestId("gym-result-g:g1").textContent).toBe("DomOstatnio: 110 kg × 3 · 15 mar 2026Najlepsza seria: 110 kg × 3 · 15 mar 2026");
    expect(screen.getByTestId("gym-result-g:g2").textContent).toContain("Fitness KlubOstatnio: 60 kg × 10");
  });

  it("machine exercise: one card per machine at a gym; the machine's gym counts, not the workout's", () => {
    setup([
      workout("a", "2026-03-01", "g1", [{ exerciseId: "cable", gymMachineId: "m1", sets: [set("40", 10)] }]),
      workout("b", "2026-03-08", "g1", [{ exerciseId: "cable", gymMachineId: "m2", sets: [set("30", 12)] }]),
      // Workout at g2, but the item is on a machine of g1.
      workout("c", "2026-03-15", "g2", [{ exerciseId: "cable", gymMachineId: "m1", sets: [set("45", 8)] }]),
      workout("d", "2026-03-22", "g2", [{ exerciseId: "cable", sets: [set("20", 12)] }]),
    ]);
    render(<StatsExerciseDetailScreen exerciseId="cable" onBack={() => {}} />);
    expect(screen.getByTestId("gym-result-m:m1").textContent).toContain("Dom · Wyciąg 1Ostatnio: 45 kg × 8 · 15 mar 2026Najlepsza seria: 45 kg × 8");
    expect(screen.getByTestId("gym-result-m:m2").textContent).toContain("Dom · Wyciąg 2Ostatnio: 30 kg × 12");
    expect(screen.getByTestId("gym-result-g:g2").textContent).toContain("Fitness KlubOstatnio: 20 kg × 12");
    fireEvent.click(screen.getByTestId("gym-filter"));
    fireEvent.click(screen.getByTestId("gym-filter-g2"));
    expect(tile("Treningi")).toBe("1");
    expect(tile("Maks. ciężar")).toBe("20 kg");
    fireEvent.click(screen.getByTestId("gym-filter"));
    fireEvent.click(screen.getByTestId("gym-filter-g1"));
    expect(tile("Treningi")).toBe("3");
    expect(tile("Maks. ciężar")).toBe("45 kg");
    // The "Maszyny" tab still compares every machine.
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toContain("Maszyny");
  });

  it("bodyweight sets without an added load read as reps", () => {
    setup([workout("a", "2026-03-01", "g1", [{ exerciseId: "pu", sets: [set("0", 12)] }])]);
    render(<StatsExerciseDetailScreen exerciseId="pu" onBack={() => {}} />);
    expect(screen.getByTestId("gym-result-g:g1").textContent).toContain("Ostatnio: 12 powt.");
  });
});

describe("GymWeightsScreen (#335)", () => {
  it("picks a gym (the newest first) and lists its exercises with last and best set", () => {
    setup([
      ...twoGyms(),
      workout("d", "2026-03-22", "g2", [{ exerciseId: "cable", gymMachineId: null, sets: [set("20", 12)] }]),
    ]);
    const open = vi.fn();
    render(<GymWeightsScreen onBack={() => {}} onOpenExercise={open} />);
    expect(screen.getByTestId("gym-weights-picker-g2").getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByTestId("gym-weights-picker-all")).toBeNull();
    expect(screen.getByTestId("gym-weights-row-cable-g:g2").textContent).toBe("WyciągOstatnio: 20 kg × 12 · 22 mar 2026Najlepsza seria: 20 kg × 12 · 22 mar 2026");
    expect(screen.getByTestId("gym-weights-row-squat-g:g2").textContent).toContain("Ostatnio: 60 kg × 10");
    fireEvent.click(screen.getByTestId("gym-weights-picker-g1"));
    expect(screen.queryByTestId("gym-weights-row-cable-g:g2")).toBeNull();
    expect(screen.getByTestId("gym-weights-row-squat-g:g1").textContent).toBe("PrzysiadOstatnio: 110 kg × 3 · 15 mar 2026Najlepsza seria: 110 kg × 3 · 15 mar 2026");
    fireEvent.click(screen.getByTestId("gym-weights-row-squat-g:g1"));
    expect(open).toHaveBeenCalledWith("squat");
  });

  it("a machine exercise has one row per machine", () => {
    setup([
      workout("a", "2026-03-01", "g1", [{ exerciseId: "cable", gymMachineId: "m1", sets: [set("40", 10)] }]),
      workout("b", "2026-03-08", "g1", [{ exerciseId: "cable", gymMachineId: "m2", sets: [set("30", 12)] }]),
    ]);
    render(<GymWeightsScreen onBack={() => {}} />);
    expect(screen.queryByTestId("gym-weights-picker")).toBeNull();
    expect(screen.getByTestId("gym-weights-row-cable-m:m1").textContent).toContain("Wyciąg · Wyciąg 1");
    expect(screen.getByTestId("gym-weights-row-cable-m:m2").textContent).toContain("Wyciąg · Wyciąg 2");
  });

  it("without completed workouts it says so", () => {
    setup([]);
    render(<GymWeightsScreen onBack={() => {}} />);
    expect(screen.getByText("Tu zobaczysz swoje ciężary")).toBeTruthy();
  });
});

describe("entry 'Ciężary na siłowniach' (#335; in Statystyki since #401)", () => {
  it("is gone from the Ćwiczenia list", () => {
    setup([]);
    render(<ExercisesScreen onAddExercise={() => {}} onOpenExercise={() => {}} />);
    expect(screen.queryByTestId("open-gym-weights")).toBeNull();
  });
});
