import { fireEvent, screen } from "@testing-library/react-native";
import { createPlan, getActiveWorkout, setActivePlan, setPlanFavorite } from "@/db/repositories";
import { seedExercise, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import { renderThemed } from "@/ui/testUtils";
import { NewWorkoutSheet } from "./NewWorkoutSheet";

const mockWorld: { ctx: Ctx } = { ctx: null as unknown as Ctx };
const mockRouter = { replace: jest.fn(), dismissTo: jest.fn(), back: jest.fn(), canGoBack: () => true };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));
jest.mock("@/features/gyms/GymMap", () => ({ GymMap: () => null })); // native map
jest.mock("react-native-keyboard-controller", () => ({ KeyboardAvoidingView: ({ children }: { children: unknown }) => children }));
jest.mock("@/providers", () => ({
  useDb: () => ({ db: mockWorld.ctx.db, userId: mockWorld.ctx.userId }),
  useAction: () => (run: (ctx: Ctx) => unknown) => run(mockWorld.ctx),
  useDbQuery: (read: (db: Db) => unknown) => read(mockWorld.ctx.db),
}));

const G = "aaaaaaaa-0000-4000-8000-000000000001";

/** One tap starts a workout (#166). */
describe("NewWorkoutSheet", () => {
  let planId: string;
  beforeEach(() => {
    mockWorld.ctx = setupWorld().ctx;
    seedExercise(mockWorld.ctx.db, "e1", "Wyciskanie");
    planId = createPlan(mockWorld.ctx, { name: "Push dzień", shortName: "Push", exerciseIds: ["e1"], isPublic: false }).id;
    setPlanFavorite(mockWorld.ctx, planId, true);
  });

  it("a tap on a plan starts it with the plan's short name", async () => {
    await renderThemed(<NewWorkoutSheet />);
    expect(screen.queryByTestId("workout-name")).toBeNull();
    expect(screen.getByText("Push")).toBeOnTheScreen();
    expect(screen.getByText("Push dzień")).toBeOnTheScreen(); // built-in plans share short names, so both show
    await fireEvent.press(screen.getByTestId(`plan-option-${planId}`));
    const w = getActiveWorkout(mockWorld.ctx.db)!;
    expect(w).toMatchObject({ workoutPlanId: planId, workoutName: "Push", items: [] });
    expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: "/workout/[id]", params: { id: w.id } });
  });

  it("'Pusty trening' starts without a plan and uses the name from 'Data i siłownia'", async () => {
    await renderThemed(<NewWorkoutSheet />);
    await fireEvent.press(screen.getByTestId("workout-options"));
    await fireEvent.changeText(screen.getByTestId("workout-name"), "Moja nazwa");
    await fireEvent.press(screen.getByText("Pusty trening"));
    expect(getActiveWorkout(mockWorld.ctx.db)).toMatchObject({ workoutPlanId: null, workoutName: "Moja nazwa" });
  });

  it("shows favourites; the other plans unfold under 'Pozostałe plany' and fold back from the top (#287)", async () => {
    const other = createPlan(mockWorld.ctx, { name: "Nogi", exerciseIds: ["e1"], isPublic: false }).id;
    await renderThemed(<NewWorkoutSheet />);
    expect(screen.queryByTestId(`plan-option-${other}`)).toBeNull();
    await fireEvent.press(screen.getByTestId("plans-show-others"));
    expect(screen.getByTestId(`plan-option-${other}`)).toBeOnTheScreen();
    expect(screen.getByTestId("plans-show-others")).toHaveTextContent("Zwiń pozostałe plany");
    await fireEvent.press(screen.getByTestId("plans-show-others"));
    expect(screen.queryByTestId(`plan-option-${other}`)).toBeNull();
  });

  it("the active plan comes first: today's day with the big button, the others under it, not repeated below (ADR 073, 076)", async () => {
    const day = (dayName: string, dayOrder: number) => createPlan(mockWorld.ctx, { name: `Split - ${dayName}`, exerciseIds: ["e1"], isPublic: false, programId: G, programName: "Split", dayName, dayOrder }).id;
    const [a, b] = [day("Góra", 0), day("Dół", 1)];
    setActivePlan(mockWorld.ctx, G);
    await renderThemed(<NewWorkoutSheet />);
    expect(screen.getByTestId("sheet-active-plan")).toHaveTextContent(/^Dziś.*Góra.*Split · 1 ćwiczenie.*Rozpocznij trening.*Inny dzień planu.*Dół/);
    expect(screen.getByTestId(`plan-option-${a}`)).toHaveTextContent("Rozpocznij trening");
    // The favourite stands in "Inne treningi" (ADR 125), so nothing is left to fold away.
    expect(screen.getByTestId("other-workouts")).toHaveTextContent(/^Inne treningi.*Push dzień.*1 ćw\./);
    expect(screen.queryByTestId("plans-show-others")).toBeNull();
    await fireEvent.press(screen.getByTestId(`plan-option-${b}`));
    expect(getActiveWorkout(mockWorld.ctx.db)).toMatchObject({ workoutPlanId: b, items: [] });
  });

  it("without favourites the plans still wait under 'Pozostałe plany'", async () => {
    setPlanFavorite(mockWorld.ctx, planId, false);
    await renderThemed(<NewWorkoutSheet />);
    expect(screen.queryByTestId(`plan-option-${planId}`)).toBeNull();
    await fireEvent.press(screen.getByTestId("plans-show-others"));
    expect(screen.getByTestId(`plan-option-${planId}`)).toBeOnTheScreen();
  });

  it("without an own plan a button leads to the ready ones", async () => {
    mockWorld.ctx = setupWorld().ctx;
    await renderThemed(<NewWorkoutSheet />);
    await fireEvent.press(screen.getByText("Zobacz gotowe plany"));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/plans");
  });
});
