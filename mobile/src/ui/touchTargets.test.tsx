import { fireEvent, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import type { WorkoutItem } from "@/domain/types";
import { WorkoutItemCard } from "@/features/workouts/WorkoutItemCard";
import { renderThemed } from "@/ui/testUtils";
import { BottomBar } from "./navigation/BottomBar";
import { MIN_TOUCH, slopFor, touchBox } from "./touch";

// SwipeToDelete (#146) wraps set rows in a GestureDetector; render it as a pass-through here.
jest.mock("react-native-gesture-handler", () => ({ GestureDetector: ({ children }: { children: unknown }) => children, usePanGesture: () => ({}) }));

// Touch targets >= 44x44 (#168): visual size + hitSlop of the rendered host element.
function box(testID: string) {
  const el = screen.getByTestId(testID);
  const style = StyleSheet.flatten(el.props.style) ?? {};
  const width = (style.width as number | undefined) ?? MIN_TOUCH;
  const height = (style.height as number | undefined) ?? MIN_TOUCH;
  return touchBox(width, height, el.props.hitSlop);
}
function expectTouchable(testID: string) {
  const b = box(testID);
  expect(b.width).toBeGreaterThanOrEqual(MIN_TOUCH);
  expect(b.height).toBeGreaterThanOrEqual(MIN_TOUCH);
}

const item: WorkoutItem = {
  id: "i1",
  workoutId: "w1",
  exerciseId: "e1",
  orderInWorkout: 1,
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-01T10:00:00.000Z",
  exercise: { id: "e1", name: "Wyciskanie", muscleGroups: ["CHEST"] },
  sets: [
    { id: "s1", itemId: "i1", setNumber: 1, weight: "60", repetitions: 8, createdAt: "2026-01-01T10:00:00.000Z", updatedAt: "2026-01-01T10:00:00.000Z" },
  ],
};

describe("touch targets (#168)", () => {
  it("slopFor lifts a box to 44", () => {
    expect(slopFor(32)).toBe(6);
    expect(slopFor(44)).toBe(0);
    expect(touchBox(32, 32, slopFor(32)).width).toBe(44);
  });

  it("bottom bar tabs are at least 44x44; the menu button left the bar for the top strip (#141)", async () => {
    await renderThemed(<BottomBar activeTab="trainings" onTabPress={jest.fn()} onAddWorkout={jest.fn()} />);
    expect(screen.queryByTestId("top-menu")).toBeNull();
    for (const id of ["bar-tab-trainings", "bar-tab-exercises", "bar-tab-plans", "bar-tab-stats"]) {
      expect(StyleSheet.flatten(screen.getByTestId(id).props.style).minWidth).toBeGreaterThanOrEqual(MIN_TOUCH);
      expectTouchable(id);
    }
  });

  const card = (it: WorkoutItem) => (
    <WorkoutItemCard
      item={it}
      number={1}
      canEdit
      isExpanded
      previousSets={[]}
      onToggle={jest.fn()}
      onAddSet={jest.fn()}
      onUpdateSet={jest.fn()}
      onDeleteSet={jest.fn()}
      onDeleteItem={jest.fn()}
      onUpdateNotes={jest.fn()}
    />
  );

  it("draft-set and exercise-card buttons have a >= 44 hit area", async () => {
    await renderThemed(card({ ...item, sets: [] }));
    await fireEvent.press(screen.getByText("+ Dodaj serię"));
    for (const id of ["draft-confirm", "draft-cancel", "item-more-1"]) expectTouchable(id);
  });

  it("the ready set's tick and numbers have a >= 44 hit area (#333)", async () => {
    await renderThemed(
      <WorkoutItemCard item={{ ...item, sets: [] }} number={1} canEdit isExpanded previousSets={[{ setNumber: 1, weight: "60", repetitions: 8 }]} onToggle={jest.fn()} onAddSet={jest.fn()} onUpdateSet={jest.fn()} onDeleteSet={jest.fn()} onDeleteItem={jest.fn()} onUpdateNotes={jest.fn()} />,
    );
    for (const id of ["ready-set-save", "ready-set-edit"]) expectTouchable(id);
  });

  it("saved-set buttons have a >= 44 hit area", async () => {
    await renderThemed(card(item));
    expectTouchable("set-delete-1");
  });
});
