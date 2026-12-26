import { fireEvent, screen } from "@testing-library/react-native";
import type { WorkoutPlan } from "@/domain/types";
import { renderThemed } from "@/ui/testUtils";
import { PlanMatchCard } from "./PlanMatchCard";

const day = (programName: string, dayName: string, dayOrder: number): WorkoutPlan =>
  ({ id: `${programName}-${dayName}`, name: `${programName} - ${dayName}`, programId: programName, programName, dayName, dayOrder, creatorUserId: null, isPublic: true, isFavorite: false, items: [{ id: "i", exerciseId: "e", orderInPlan: 0, exercise: { name: `Ćwiczenie ${dayName}` } }] }) as unknown as WorkoutPlan;
const plans = [day("FBW Kobieta", "Trening A", 0), day("Góra/dół Kobieta", "Dół A", 0), day("Pośladki i całe ciało Kobieta", "Dzień 1", 0), day("FBW Mężczyzna", "Trening B", 1), day("FBW Mężczyzna", "Trening A", 0), day("Góra/dół Mężczyzna", "Góra A", 0)];
const show = async (list = plans) => {
  const props = { onChoose: jest.fn(), onOpenPlans: jest.fn(), onEmptyWorkout: jest.fn() };
  await renderThemed(<PlanMatchCard plans={list} {...props} />);
  return props;
};
const tap = (id: string) => fireEvent.press(screen.getByTestId(`plan-match-${id}`));

describe("PlanMatchCard (ADR 100)", () => {
  it("a beginner answers two questions, sees the plan with its days and chooses it", async () => {
    const p = await show();
    await tap("start");
    await tap("men");
    await tap("new");
    expect(screen.getByRole("header")).toHaveTextContent("FBW Mężczyzna");
    expect(screen.getByText("Ćwiczenie Trening B")).toBeOnTheScreen();
    await tap("choose");
    expect(p.onChoose).toHaveBeenCalledWith(expect.objectContaining({ id: "FBW Mężczyzna-Trening A" }));
  });

  it("the second plan can be seen and chosen", async () => {
    const p = await show();
    await tap("start");
    await tap("women");
    await tap("new");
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
    await tap("skip");
    await tap("skip");
    expect(screen.getByRole("header")).toHaveTextContent("FBW Mężczyzna");
    await tap("back");
    await tap("back");
    await tap("back");
    expect(screen.getByTestId("plan-match-men")).toBeSelected();
  });

  it("without built-in plans on the device only the blank workout is offered", async () => {
    const p = await show([]);
    expect(screen.queryByTestId("plan-match-start")).toBeNull();
    expect(screen.queryByTestId("plan-match-all")).toBeNull();
    await tap("empty");
    expect(p.onEmptyWorkout).toHaveBeenCalledTimes(1);
  });
});
