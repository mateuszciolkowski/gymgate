import { useState } from "react";
import { Text } from "react-native";
import { fireEvent, screen } from "@testing-library/react-native";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { loadWeightUnit, saveWeightUnit } from "@/features/settings/weightUnitStore";
import type { WeightUnit } from "@/domain/weightUnit";
import { renderThemed } from "@/ui/testUtils";
import { SetEditor } from "./SetEditor";
import { WorkoutItemCard, type ItemCardProps } from "./WorkoutItemCard";

jest.mock("react-native-gesture-handler", () => ({ GestureDetector: ({ children }: { children: unknown }) => children, usePanGesture: () => ({}) }));
jest.mock("@/providers", () => ({ useAction: () => () => undefined }));

const NOW = "2026-03-01T10:00:00.000Z";
const set = (weight: string, repetitions = 10) => ({ id: "s1", itemId: "i1", setNumber: 1, weight, repetitions, createdAt: NOW, updatedAt: NOW });
const item = (sets: ReturnType<typeof set>[] = []) =>
  ({ id: "i1", workoutId: "w", exerciseId: "e1", orderInWorkout: 1, createdAt: NOW, updatedAt: NOW, sets, exercise: { id: "e1", name: "Wyciąg", muscleGroups: ["BACK"], equipment: "CABLE" } }) as unknown as ItemCardProps["item"];
const props = (over: Partial<ItemCardProps> = {}) =>
  ({
    item: item(), number: 1, canEdit: true, isExpanded: true, gymId: "g1", previousSets: [{ setNumber: 1, weight: "60", repetitions: 10 }],
    onToggle: jest.fn(), onAddSet: jest.fn(), onUpdateSet: jest.fn(), onDeleteSet: jest.fn(), onDeleteItem: jest.fn(), onUpdateNotes: jest.fn(),
    ...over,
  }) as unknown as ItemCardProps;

const kv = new Map<string, string>();
beforeEach(() => {
  kv.clear();
  setProgressionStore({ getItemSync: (k: string) => kv.get(k) ?? null, setItemSync: (k: string, v: string) => void kv.set(k, v) } as Parameters<typeof setProgressionStore>[0]);
});
afterEach(() => setProgressionStore(null));

describe("pounds on one machine (ADR 085)", () => {
  async function editor(initial: WeightUnit) {
    const onConfirm = jest.fn();
    function Harness() {
      const [unit, setUnit] = useState(initial);
      return <SetEditor setNumber={1} initialWeight="60" initialReps="8" testIDPrefix="set" onConfirm={onConfirm} onCancel={jest.fn()} unit={unit} onUnitChange={setUnit} />;
    }
    await renderThemed(<Harness />);
    return onConfirm;
  }
  const save = () => fireEvent.press(screen.getByRole("button", { name: "Zapisz serię" }));
  const weight = () => screen.getByTestId("set-weight").props.value;

  it("a typed number keeps its digits when the unit changes, and is saved in kg", async () => {
    const onConfirm = await editor("kg");
    await fireEvent.changeText(screen.getByTestId("set-weight"), "135");
    await fireEvent.press(screen.getByTestId("set-unit-lb"));
    expect(weight()).toBe("135");
    expect(screen.getByTestId("set-in-kg")).toHaveTextContent("W historii: 61,23 kg");
    await save();
    expect(onConfirm).toHaveBeenCalledWith(61.23, 8);
  });

  it("an untouched weight is converted, and saving it changes nothing", async () => {
    const onConfirm = await editor("kg");
    await fireEvent.press(screen.getByTestId("set-unit-lb"));
    expect(weight()).toBe("132,3");
    await save();
    expect(onConfirm).toHaveBeenCalledWith(60, 8);
    await fireEvent.press(screen.getByTestId("set-unit-kg"));
    expect(weight()).toBe("60");
  });

  it("a stepped weight switched there and back is the same number", async () => {
    await editor("kg");
    await fireEvent.press(screen.getByRole("button", { name: "Zwiększ ciężar o 2,5 kg" }));
    await fireEvent.press(screen.getByTestId("set-unit-lb"));
    expect(weight()).toBe("137,8");
    await fireEvent.press(screen.getByTestId("set-unit-kg"));
    expect(weight()).toBe("62,5");
  });

  it("the buttons step by 5 lb, from a converted weight to the next full step", async () => {
    const onConfirm = await editor("lb");
    await fireEvent.press(screen.getByRole("button", { name: "Zwiększ ciężar o 5 lb" }));
    expect(weight()).toBe("135");
    await save();
    expect(onConfirm).toHaveBeenCalledWith(61.23, 8);
  });

  it("the switch is remembered for the machine and turns the choices of the next sets to pounds", async () => {
    const p = props();
    const { unmount } = await renderThemed(<WorkoutItemCard {...p} />);
    expect(screen.getByTestId("set-choice-last")).toHaveTextContent(/60 kg × 10/);
    await fireEvent.press(screen.getByTestId("add-set-1"));
    await fireEvent.press(screen.getByTestId("draft-unit-lb"));
    expect(loadWeightUnit("e1@g1")).toBe("lb");
    expect(loadWeightUnit("e1@g2")).toBe("kg");
    await unmount();
    await renderThemed(<WorkoutItemCard {...p} />);
    await fireEvent.press(screen.getByTestId("set-choice-last"));
    // 60 kg is 132,3 lb, which no stack has: 130 lb is offered and saved.
    expect(p.onAddSet).toHaveBeenCalledWith("i1", expect.objectContaining({ weight: 58.97, repetitions: 10 }));
  });

  it("saved sets are shown in the unit of the machine; a finished workout stays in kg", async () => {
    saveWeightUnit("e1@g1", "lb");
    const { unmount } = await renderThemed(<WorkoutItemCard {...props({ item: item([set("61.23")]) })} />);
    expect(screen.getByText("135")).toBeOnTheScreen();
    await unmount();
    await renderThemed(<WorkoutItemCard {...props({ item: item([set("61.23")]), canEdit: false })} />);
    expect(screen.getByText("61,23")).toBeOnTheScreen();
  });

  it("about 2,2 times more than last time offers 'to były funty', which converts that set and the machine", async () => {
    const machine = { exerciseId: "e1", gymMachineId: null, setup: "g:g1", hint: null, lastBest: 80, choices: [], ratios: { setups: {} }, label: "Standardowa", showChip: false } as unknown as ItemCardProps["machine"];
    const p = props({ machine });
    function Harness() {
      const [sets, setSets] = useState<ReturnType<typeof set>[]>([]);
      return (
        <>
          <Text testID="save-set" onPress={() => setSets([set("135")])} />
          <WorkoutItemCard {...p} item={item(sets)} />
        </>
      );
    }
    await renderThemed(<Harness />);
    await fireEvent.press(screen.getByTestId("save-set"));
    await fireEvent.press(screen.getByText("Funty czy inna maszyna?"));
    await fireEvent.press(screen.getByTestId("jump-pounds"));
    expect(p.onUpdateSet).toHaveBeenCalledWith("s1", { weight: 61.23 });
    expect(loadWeightUnit("e1@g1")).toBe("lb");
  });
});
