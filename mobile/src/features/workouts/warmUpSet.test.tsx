import { fireEvent, screen } from "@testing-library/react-native";
import { WARM_UP_STORAGE_KEY } from "@/domain/timedSets";
import type { WorkoutItem } from "@/domain/types";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { renderThemed } from "@/ui/testUtils";
import { WorkoutItemCard } from "./WorkoutItemCard";

jest.mock("react-native-gesture-handler", () => ({ GestureDetector: ({ children }: { children: unknown }) => children, usePanGesture: () => ({}) }));

const at = "2026-01-01T10:00:00.000Z";
const set = (n: number, weight: string, warmUp = false) => ({ id: `s${n}`, itemId: "i1", setNumber: n, weight, repetitions: 5, warmUp, createdAt: at, updatedAt: at });
const props = (sets: ReturnType<typeof set>[]) => ({
  item: { id: "i1", workoutId: "w1", exerciseId: "e1", orderInWorkout: 1, createdAt: at, updatedAt: at, exercise: { id: "e1", name: "Wyciskanie hantli", muscleGroups: ["CHEST"] }, sets } as WorkoutItem,
  number: 1, canEdit: true, isExpanded: true, onToggle: jest.fn(), onAddSet: jest.fn(), onUpdateSet: jest.fn(), onDeleteSet: jest.fn(), onDeleteItem: jest.fn(), onUpdateNotes: jest.fn(), onPlannedSetsDone: jest.fn(),
});

describe("warm-up sets (#587, ADR 154)", () => {
  const device = new Map<string, string>();
  beforeEach(() => {
    device.clear();
    setProgressionStore({ getItemSync: (k) => device.get(k) ?? null, setItemSync: (k, v) => void device.set(k, v) });
  });
  afterEach(() => setProgressionStore(null));

  it("no switch until the option is on", async () => {
    await renderThemed(<WorkoutItemCard {...props([set(1, "40")])} />);
    await fireEvent.press(screen.getByText("Wpisz inny wynik"));
    expect(screen.queryByTestId("draft-warm-up")).toBeNull();
  });

  it("a set saved as a warm-up does not finish the planned sets", async () => {
    device.set(WARM_UP_STORAGE_KEY, "1");
    const p = props([set(1, "40"), set(2, "40")]);
    await renderThemed(<WorkoutItemCard {...p} />);
    await fireEvent.press(screen.getByText("Wpisz inny wynik"));
    await fireEvent.press(screen.getByTestId("draft-warm-up"));
    await fireEvent.press(screen.getByTestId("draft-confirm"));
    expect(p.onAddSet).toHaveBeenCalledWith("i1", { weight: 40, repetitions: 5, warmUp: true });
    expect(p.onPlannedSetsDone).not.toHaveBeenCalled();
  });

  it("is named and takes no number; the mark can be taken away also with the option off", async () => {
    const p = props([set(1, "20", true), set(2, "40")]);
    await renderThemed(<WorkoutItemCard {...p} />);
    expect(screen.getByTestId("set-row-w1")).toHaveTextContent(/^RRozgrzewka/);
    expect(screen.getByTestId("set-row-1")).toHaveTextContent(/^Seria 1/);
    await fireEvent.press(screen.getByTestId("set-edit-w1"));
    await fireEvent.press(screen.getByTestId("set-w1-warm-up"));
    await fireEvent.press(screen.getByTestId("set-w1-confirm"));
    expect(p.onUpdateSet).toHaveBeenCalledWith("s1", { warmUp: false });
  });
});
