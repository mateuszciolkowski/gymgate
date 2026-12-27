import { fireEvent, screen } from "@testing-library/react-native";
import type { WorkoutPlan } from "@/domain/types";
import { renderThemed } from "@/ui/testUtils";
import { PlanMatchCard } from "./PlanMatchCard";

jest.mock("./queries", () => ({ useExercises: () => [{ id: "e", name: "Ze zdjęciem", muscleGroups: ["CHEST"], photos: [{ id: "p", photoStage: "START", photoUrl: "a.jpeg" }] }, { id: "fly", name: "Rozpiętki na maszynie", muscleGroups: ["CHEST"], photos: [] }] }));

const day = (programName: string, dayName: string, dayOrder: number): WorkoutPlan =>
  ({ id: `${programName}-${dayName}`, name: `${programName} - ${dayName}`, programId: programName, programName, dayName, dayOrder, creatorUserId: null, isPublic: true, isFavorite: false, items: [{ id: "i", exerciseId: "e", orderInPlan: 0, exercise: { name: `Ćwiczenie ${dayName}`, muscleGroups: ["CHEST"] } }] }) as unknown as WorkoutPlan;
const plans = [day("FBW Kobieta", "Trening A", 0), day("Góra/dół Kobieta", "Dół A", 0), day("Mocne pośladki Kobieta", "Dzień 1", 0), day("FBW Mężczyzna", "Trening B", 1), day("FBW Mężczyzna", "Trening A", 0), day("Góra/dół Mężczyzna", "Góra A", 0)];
const show = async (list = plans) => {
  const props = { onChoose: jest.fn(), onOpenPlans: jest.fn(), onEmptyWorkout: jest.fn(), onDismiss: jest.fn() };
  await renderThemed(<PlanMatchCard plans={list} {...props} />);
  return props;
};
const tap = (id: string) => fireEvent.press(screen.getByTestId(`plan-match-${id}`));

describe("PlanMatchCard (ADR 100)", () => {
  /** The answers after "Damski" / "Męski" up to the parts. */
  const REST = ["new", "strength", "3", "60", "free"];
  const answer = async (...ids: string[]) => {
    for (const id of ids) await tap(id);
  };

  it("seven questions, then the plan one day at a time with every exercise on its own, and it can be chosen", async () => {
    const p = await show();
    await answer("start", "men");
    expect(screen.getByText("Pytanie 2 z 7")).toBeOnTheScreen();
    await answer(...REST);
    expect(screen.getByText("Pytanie 7 z 7")).toBeOnTheScreen();
    await tap("next");
    expect(screen.getByRole("header")).toHaveTextContent("FBW Mężczyzna");
    expect(screen.queryByTestId("plan-match-note")).toBeNull();
    expect(screen.getByText("Ćwiczenie Trening A")).toBeOnTheScreen();
    expect(screen.getByText("Klatka")).toBeOnTheScreen();
    expect(screen.getByTestId("item-photo")).toBeOnTheScreen();
    expect(screen.queryByText("Ćwiczenie Trening B")).toBeNull();
    await tap("day-1");
    expect(screen.getByText("Ćwiczenie Trening B")).toBeOnTheScreen();
    await tap("choose");
    expect(p.onChoose).toHaveBeenCalledWith(expect.objectContaining({ id: "FBW Mężczyzna-Trening A" }), null);
  });

  it("up to three parts to focus on; the plan gets exercises for them, marked, and is chosen with them (ADR 115)", async () => {
    const p = await show();
    await answer("start", "men", ...REST, "CHEST", "BACK", "SHOULDERS", "ABS", "BACK", "SHOULDERS");
    expect(screen.getByTestId("plan-match-CHEST")).toBeSelected();
    for (const id of ["BACK", "ABS"]) expect(screen.getByTestId(`plan-match-${id}`)).not.toBeSelected();
    await tap("next");
    expect(screen.getByTestId("plan-match-note")).toHaveTextContent("Dopasowane do Ciebie: więcej na klatkę.");
    expect(screen.getByText("Rozpiętki na maszynie")).toBeOnTheScreen();
    expect(screen.getByText("Klatka · dodane dla Ciebie")).toBeOnTheScreen();
    await tap("choose");
    const [first, fitted] = p.onChoose.mock.calls[0];
    expect(first.id).toBe("FBW Mężczyzna-Trening A");
    expect(fitted.get("FBW Mężczyzna-Trening A")).toEqual(["e", "fly"]);
  });

  it("the second plan can be seen and chosen", async () => {
    const p = await show();
    await answer("start", "women", ...REST, "GLUTES", "next");
    expect(screen.getByRole("header")).toHaveTextContent("Mocne pośladki Kobieta");
    await answer("other", "choose");
    expect(p.onChoose).toHaveBeenCalledWith(expect.objectContaining({ id: "FBW Kobieta-Trening A" }), null);
  });

  it("Pomiń goes on without an answer, Wstecz keeps the answers", async () => {
    await show();
    await tap("start");
    expect(screen.queryByTestId("plan-match-skip")).toBeNull();
    await tap("men");
    for (let i = 0; i < 5; i++) await tap("skip");
    await tap("next");
    expect(screen.getByRole("header")).toHaveTextContent("FBW Mężczyzna");
    for (let i = 0; i < 7; i++) await tap("back");
    expect(screen.getByTestId("plan-match-men")).toBeSelected();
  });

  it("without built-in plans on the device only the blank workout is offered", async () => {
    const p = await show([]);
    expect(screen.queryByTestId("plan-match-start")).toBeNull();
    expect(screen.queryByTestId("plan-match-men")).toBeNull();
    await tap("empty");
    expect(p.onEmptyWorkout).toHaveBeenCalledTimes(1);
  });
});
