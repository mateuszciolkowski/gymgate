import { fireEvent, screen } from "@testing-library/react-native";
import type { WorkoutPlan } from "@/domain/types";
import { renderThemed } from "@/ui/testUtils";
import { PlanMatchCard } from "./PlanMatchCard";

jest.mock("./queries", () => ({ useExercises: () => [{ id: "e", name: "Ze zdjęciem", muscleGroups: ["CHEST"], photos: [{ id: "p", photoStage: "START", photoUrl: "a.jpeg" }] }] }));

const day = (programName: string, dayName: string, dayOrder: number): WorkoutPlan =>
  ({ id: `${programName}-${dayName}`, name: `${programName} - ${dayName}`, programId: programName, programName, dayName, dayOrder, creatorUserId: null, isPublic: true, isFavorite: false, items: [{ id: "i", exerciseId: "e", orderInPlan: 0, exercise: { name: `Ćwiczenie ${dayName}`, muscleGroups: ["CHEST"] } }] }) as unknown as WorkoutPlan;
const plans = [day("FBW Kobieta", "Trening A", 0), day("Góra/dół Kobieta", "Dół A", 0), day("Pośladki i całe ciało Kobieta", "Dzień 1", 0), day("FBW Mężczyzna", "Trening B", 1), day("FBW Mężczyzna", "Trening A", 0), day("Góra/dół Mężczyzna", "Góra A", 0)];
const show = async (list = plans) => {
  const props = { onChoose: jest.fn(), onOpenPlans: jest.fn(), onEmptyWorkout: jest.fn(), onDismiss: jest.fn() };
  await renderThemed(<PlanMatchCard plans={list} {...props} />);
  return props;
};
const tap = (id: string) => fireEvent.press(screen.getByTestId(`plan-match-${id}`));

describe("PlanMatchCard (ADR 100)", () => {
  it("four questions, then the plan one day at a time with every exercise on its own, and it can be chosen", async () => {
    const p = await show();
    await tap("start");
    await tap("men");
    expect(screen.getByText("Pytanie 2 z 4")).toBeOnTheScreen();
    await tap("new");
    await tap("3");
    expect(screen.queryByTestId("plan-match-glutes")).toBeNull();
    await tap("strength");
    expect(screen.getByRole("header")).toHaveTextContent("FBW Mężczyzna");
    expect(screen.getByText("Ćwiczenie Trening A")).toBeOnTheScreen();
    expect(screen.getByText("Klatka")).toBeOnTheScreen();
    expect(screen.getByTestId("item-photo")).toBeOnTheScreen();
    expect(screen.queryByText("Ćwiczenie Trening B")).toBeNull();
    await tap("day-1");
    expect(screen.getByText("Ćwiczenie Trening B")).toBeOnTheScreen();
    await tap("choose");
    expect(p.onChoose).toHaveBeenCalledWith(expect.objectContaining({ id: "FBW Mężczyzna-Trening A" }));
  });

  it("the second plan can be seen and chosen", async () => {
    const p = await show();
    await tap("start");
    await tap("women");
    await tap("new");
    await tap("3");
    await tap("glutes");
    expect(screen.getByRole("header")).toHaveTextContent("Pośladki i całe ciało Kobieta");
    await tap("other");
    await tap("choose");
    expect(p.onChoose).toHaveBeenCalledWith(expect.objectContaining({ id: "FBW Kobieta-Trening A" }));
  });

  it("Pomiń goes on without an answer, Wstecz keeps the answers", async () => {
    await show();
    await tap("start");
    expect(screen.queryByTestId("plan-match-skip")).toBeNull();
    await tap("men");
    for (let i = 0; i < 3; i++) await tap("skip");
    expect(screen.getByRole("header")).toHaveTextContent("FBW Mężczyzna");
    for (let i = 0; i < 4; i++) await tap("back");
    expect(screen.getByTestId("plan-match-men")).toBeSelected();
  });

  it("another version of the plan starts the focus question over", async () => {
    await show();
    for (const id of ["start", "women", "new", "3", "glutes", "back", "back", "back", "back", "men", "new", "3"]) await tap(id);
    for (const id of ["all", "muscle", "strength"]) expect(screen.getByTestId(`plan-match-${id}`)).not.toBeSelected();
  });

  it("without built-in plans on the device only the blank workout is offered", async () => {
    const p = await show([]);
    expect(screen.queryByTestId("plan-match-start")).toBeNull();
    expect(screen.queryByTestId("plan-match-all")).toBeNull();
    await tap("empty");
    expect(p.onEmptyWorkout).toHaveBeenCalledTimes(1);
  });
});
