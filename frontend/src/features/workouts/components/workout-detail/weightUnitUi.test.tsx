// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { WorkoutItem } from "@/types/workout";
import { loadWeightUnit, saveWeightUnit } from "@/utils/weightUnitStore";
import { SetEditor } from "./SetEditor";
import { WorkoutItemCard } from "./WorkoutItemCard";

vi.mock("@/contexts/data", () => ({ useData: () => ({ setItemMachine: vi.fn(() => Promise.resolve()) }) }));

const NOW = "2026-03-01T10:00:00.000Z";
const set = (weight: string, repetitions = 10, setNumber = 1) => ({ id: `s${setNumber}`, itemId: "i1", setNumber, weight, repetitions, createdAt: NOW, updatedAt: NOW });
const item = (sets: ReturnType<typeof set>[] = []): WorkoutItem => ({
  id: "i1", workoutId: "w", exerciseId: "e1", orderInWorkout: 1, createdAt: NOW, updatedAt: NOW, sets,
  exercise: { id: "e1", name: "Wyciąg", muscleGroups: ["BACK"], equipment: "CABLE" },
});
type CardProps = Parameters<typeof WorkoutItemCard>[0];
const card = (over: Partial<CardProps> = {}) => {
  const props = {
    item: item(), exerciseNumber: 1, isCompleted: false, isExpanded: true, gymId: "g1",
    previousSets: [{ setNumber: 1, weight: "60", repetitions: 10 }],
    onToggleExpand: vi.fn(), onUpdateSet: vi.fn(), onDeleteSet: vi.fn(), onAddSet: vi.fn(), onDeleteExercise: vi.fn(), onUpdateExerciseNotes: vi.fn(),
    ...over,
  };
  return { props, node: <WorkoutItemCard {...(props as unknown as CardProps)} /> };
};
const lb = () => fireEvent.click(screen.getByRole("button", { name: "Funty" }));
const save = () => fireEvent.click(screen.getByRole("button", { name: "Zapisz serię" }));
const weight = () => (screen.getByLabelText(/^Ciężar/) as HTMLInputElement).value;

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("pounds on one machine (ADR 085)", () => {
  function editor(unit: "kg" | "lb", defaultWeight = "60") {
    const onConfirm = vi.fn();
    const ui = (u: "kg" | "lb") => <SetEditor setNumber={1} defaultWeight={defaultWeight} defaultReps="8" onConfirm={onConfirm} onCancel={vi.fn()} unit={u} onUnitChange={vi.fn()} />;
    const { rerender } = render(ui(unit));
    return { onConfirm, change: (u: "kg" | "lb") => rerender(ui(u)) };
  }

  it("a typed number keeps its digits when the unit changes, and is saved in kg", () => {
    const e = editor("kg");
    fireEvent.change(screen.getByLabelText("Ciężar (kg)"), { target: { value: "135" } });
    e.change("lb");
    expect(weight()).toBe("135");
    expect(screen.getByTestId("weight-in-kg").textContent).toBe("W historii: 61,23 kg");
    save();
    expect(e.onConfirm).toHaveBeenCalledWith(61.23, 8);
  });

  it("an untouched weight is converted, and saving it changes nothing", () => {
    const e = editor("kg");
    e.change("lb");
    expect(weight()).toBe("132,3");
    save();
    expect(e.onConfirm).toHaveBeenCalledWith(60, 8);
    e.change("kg");
    expect(weight()).toBe("60");
  });

  it("a stepped weight switched there and back is the same number", () => {
    const e = editor("kg");
    fireEvent.click(screen.getByRole("button", { name: "Zwiększ ciężar o 2,5 kg" }));
    e.change("lb");
    expect(weight()).toBe("137,8");
    e.change("kg");
    expect(weight()).toBe("62,5");
  });

  it("the buttons step by 5 lb, from a converted weight to the next full step", () => {
    const e = editor("lb");
    fireEvent.click(screen.getByRole("button", { name: "Zwiększ ciężar o 5 lb" }));
    expect(weight()).toBe("135");
    save();
    expect(e.onConfirm).toHaveBeenCalledWith(61.23, 8);
  });

  it("the switch is remembered for the machine and turns the choices of the next sets to pounds", () => {
    const { props, node } = card();
    render(node);
    expect(screen.getByTestId("set-choice-last").textContent).toContain("60 kg × 10");
    fireEvent.click(screen.getByTestId("set-choice-own"));
    lb();
    expect(loadWeightUnit("e1@g1")).toBe("lb");
    expect(loadWeightUnit("e1@g2")).toBe("kg");
    cleanup();
    render(node);
    fireEvent.click(screen.getByTestId("set-choice-last"));
    // 60 kg is 132,3 lb, which no stack has: 130 lb is offered and saved.
    expect(props.onAddSet).toHaveBeenCalledWith("i1", expect.objectContaining({ weight: 58.97, repetitions: 10 }));
  });

  it("saved sets are shown in the unit of the machine; a finished workout stays in kg", () => {
    saveWeightUnit("e1@g1", "lb");
    render(card({ item: item([set("61.23")]) }).node);
    expect(screen.getByRole("button", { name: /^Edytuj.*135 lb × 10/ })).toBeTruthy();
    cleanup();
    render(card({ item: item([set("61.23")]), isCompleted: true }).node);
    expect(screen.queryByText("lb")).toBeNull();
  });

  it("about 2,2 times more than last time offers 'to były funty', which converts that set and the machine", () => {
    const machine = { exerciseId: "e1", gymMachineId: null, setup: "g:g1", hint: null, lastBest: 80, choices: [], ratios: { setups: {} }, label: "Standardowa", showChip: false } as unknown as CardProps["machine"];
    const { props, node } = card({ machine });
    const { rerender } = render(node);
    act(() => rerender(<WorkoutItemCard {...(props as unknown as CardProps)} item={item([set("135")])} />));
    fireEvent.click(screen.getByText("Funty czy inna maszyna?"));
    fireEvent.click(screen.getByTestId("jump-pounds"));
    expect(props.onUpdateSet).toHaveBeenCalledWith("s1", { weight: 61.23 });
    expect(loadWeightUnit("e1@g1")).toBe("lb");
  });
});
