import { fireEvent, screen } from "@testing-library/react-native";
import { RESERVE_STORAGE_KEY } from "@/domain/timedSets";
import type { WorkoutItem } from "@/domain/types";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { renderThemed } from "@/ui/testUtils";
import { WorkoutItemCard } from "./WorkoutItemCard";

jest.mock("react-native-gesture-handler", () => ({ GestureDetector: ({ children }: { children: unknown }) => children, usePanGesture: () => ({}) }));

const at = "2026-01-01T10:00:00.000Z";
const set = (n: number, weight: string, repsInReserve: number | null = null) => ({ id: `s${n}`, itemId: "i1", setNumber: n, weight, repetitions: 5, repsInReserve, createdAt: at, updatedAt: at });
const props = (sets: ReturnType<typeof set>[]) => ({
  item: { id: "i1", workoutId: "w1", exerciseId: "e1", orderInWorkout: 1, createdAt: at, updatedAt: at, exercise: { id: "e1", name: "Wyciskanie hantli", muscleGroups: ["CHEST"] }, sets } as WorkoutItem,
  number: 1, canEdit: true, isExpanded: true, onToggle: jest.fn(), onAddSet: jest.fn(), onUpdateSet: jest.fn(), onDeleteSet: jest.fn(), onDeleteItem: jest.fn(), onUpdateNotes: jest.fn(), onPlannedSetsDone: jest.fn(),
});

describe("repetitions in reserve (#590, ADR 157)", () => {
  const device = new Map<string, string>();
  beforeEach(() => {
    device.clear();
    setProgressionStore({ getItemSync: (k) => device.get(k) ?? null, setItemSync: (k, v) => void device.set(k, v) });
  });
  afterEach(() => setProgressionStore(null));

  it("nothing is asked until the option is on", async () => {
    await renderThemed(<WorkoutItemCard {...props([set(1, "40"), set(2, "40")])} />);
    expect(screen.queryByTestId("reserve-question")).toBeNull();
  });

  it("asks about the newest set only", async () => {
    device.set(RESERVE_STORAGE_KEY, "1");
    const p = props([set(1, "40"), set(2, "40")]);
    await renderThemed(<WorkoutItemCard {...p} />);
    await fireEvent.press(screen.getByTestId("reserve-4"));
    expect(p.onUpdateSet).toHaveBeenCalledWith("s2", { repsInReserve: 4 });
    expect(p.onPlannedSetsDone).not.toHaveBeenCalled();
  });

  it("the last planned set waits: 'Pomiń' opens the next exercise", async () => {
    device.set(RESERVE_STORAGE_KEY, "1");
    const p = props([set(1, "40"), set(2, "40"), set(3, "40")]);
    await renderThemed(<WorkoutItemCard {...p} />);
    await fireEvent.press(screen.getByTestId("reserve-skip"));
    expect(p.onUpdateSet).not.toHaveBeenCalled();
    expect(p.onPlannedSetsDone).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("reserve-question")).toBeNull();
  });

  it("a rated set can be corrected and taken back also with the option off", async () => {
    const p = props([set(1, "40", 2)]);
    await renderThemed(<WorkoutItemCard {...p} />);
    expect(screen.getByTestId("set-row-1")).toHaveTextContent(/zapas 2/);
    await fireEvent.press(screen.getByTestId("set-edit-1"));
    await fireEvent.press(screen.getByTestId("reserve-2"));
    await fireEvent.press(screen.getByTestId("set-1-confirm"));
    expect(p.onUpdateSet).toHaveBeenCalledWith("s1", { repsInReserve: null });
  });
});
