import { fireEvent, screen } from "@testing-library/react-native";
import { renderThemed } from "@/ui/testUtils";
import fixture from "../../../../shared/parity/historyFilter.json";
import { TrainingsScreen } from "./TrainingsScreen";

jest.mock("@shopify/flash-list", () => ({ FlashList: jest.requireActual("react-native").FlatList }));
const mockRouter = { push: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useIsFocused: () => true }));
jest.mock("@/providers", () => ({ useDb: () => ({ userId: "u1" }) }));
const mockData = {
  workouts: fixture.workouts.map((w) => ({ ...w, items: w.items.map((i) => ({ ...i, sets: [] })) })),
  plans: [{ id: "planA", name: "Push / Pull" }],
};
jest.mock("./queries", () => ({
  useTrainings: () => ({ workouts: mockData.workouts, goals: null, builtinPlans: [] }),
  usePlansForNewWorkout: () => mockData.plans,
}));

const cards = () => screen.queryAllByTestId(/^workout-card-/).map((el) => el.props.testID);

describe("TrainingsScreen: history filters (ADR 063)", () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(fixture.now) }));
  afterEach(() => jest.useRealTimers());

  it("no visible title (the switch names it); everything sits behind Filtruj: search, period, plan, exercise (ADR 063)", async () => {
    await renderThemed(<TrainingsScreen />);
    expect(screen.queryByText("Historia")).toBeNull();
    expect(cards()).toHaveLength(5);
    expect(screen.queryByTestId("history-search")).toBeNull();
    await fireEvent.press(screen.getByTestId("history-filters-toggle"));
    await fireEvent.press(screen.getByTestId("history-period-month"));
    expect(cards()).toEqual(["workout-card-h1"]);
    expect(screen.getByText("Filtruj · 1")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("history-period-all"));
    await fireEvent.changeText(screen.getByTestId("history-search"), "osiedl");
    expect(cards()).toEqual(["workout-card-h2"]);
    await fireEvent.changeText(screen.getByTestId("history-search"), "");
    await fireEvent.press(screen.getByTestId("history-plan-none"));
    expect(cards()).toEqual(["workout-card-h4"]);
    await fireEvent.press(screen.getByTestId("history-exercise-squat"));
    expect(screen.getByTestId("history-no-match")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("history-clear"));
    expect(cards()).toHaveLength(5);
  });

  it("the gym group shows only with more than one gym", async () => {
    await renderThemed(<TrainingsScreen />);
    await fireEvent.press(screen.getByTestId("history-filters-toggle"));
    await fireEvent.press(screen.getByTestId("history-gym-g1"));
    expect(cards()).toEqual(["workout-card-h1", "workout-card-h3", "workout-card-h5"]);
  });
});
