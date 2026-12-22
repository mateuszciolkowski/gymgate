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

  const press = (id: string) => fireEvent.press(screen.getByTestId(id));
  const pick = async (list: string, option: string) => {
    await press(`history-list-${list}`);
    await press(`history-option-${option}`);
  };

  it("no visible title (the switch names it); every filter sits in one window (ADR 063, 078)", async () => {
    await renderThemed(<TrainingsScreen />);
    expect(screen.queryByText("Historia")).toBeNull();
    expect(cards()).toHaveLength(5);
    expect(screen.queryByTestId("history-search")).toBeNull();
    await press("history-filters-toggle");
    await press("history-period-month");
    expect(cards()).toEqual(["workout-card-h1"]);
    await press("history-period-all");
    await fireEvent.changeText(screen.getByTestId("history-search"), "osiedl");
    expect(cards()).toEqual(["workout-card-h2"]);
    await press("history-filter-clear");
    await pick("gym", "g1");
    expect(screen.getByTestId("history-list-gym")).toHaveTextContent("SiłowniaZdrofit");
    expect(screen.getByTestId("history-filter-show")).toHaveTextContent("Pokaż 3 treningi");
    await press("history-filter-show");
    expect(screen.queryByTestId("history-filter-panel")).toBeNull();
    expect(cards()).toEqual(["workout-card-h1", "workout-card-h3", "workout-card-h5"]);
  });

  it("set filters are chips above the list; a tap removes one, 'Wyczyść' all", async () => {
    await renderThemed(<TrainingsScreen />);
    await press("history-filters-toggle");
    await pick("planId", "none");
    await pick("exerciseId", "squat");
    expect(screen.getByTestId("history-filter-show")).toBeDisabled();
    await fireEvent.press(screen.getByLabelText("Zamknij"));
    expect(screen.getByTestId("history-no-match")).toBeOnTheScreen();
    expect(screen.getByText("Filtruj · 2")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText("Usuń filtr: Bez planu"));
    expect(cards()).toEqual(["workout-card-h2"]);
    await press("history-chip-exerciseId");
    expect(cards()).toHaveLength(5);
    expect(screen.queryByTestId("history-chip-exerciseId")).toBeNull();
  });

  it("a list is a second step: the arrow goes back to the filters, 'Dowolne' clears it", async () => {
    await renderThemed(<TrainingsScreen />);
    await press("history-filters-toggle");
    await pick("exerciseId", "squat");
    await press("history-list-exerciseId");
    await press("modal-back");
    expect(screen.getByText("Filtruj treningi")).toBeOnTheScreen();
    await pick("exerciseId", "any");
    expect(cards()).toHaveLength(5);
  });

  it("the gym row shows only with more than one gym", async () => {
    const all = mockData.workouts;
    mockData.workouts = all.filter((w) => w.gymId !== "g2");
    await renderThemed(<TrainingsScreen />);
    mockData.workouts = all;
    await press("history-filters-toggle");
    expect(screen.queryByTestId("history-list-gym")).toBeNull();
    expect(screen.getByTestId("history-list-planId")).toBeOnTheScreen();
  });

  it("workouts are grouped by month, in the chosen order; a tap opens one (ADR 078)", async () => {
    await renderThemed(<TrainingsScreen />);
    const months = () => screen.getAllByRole("header").map((h) => h.props.children);
    expect(months()).toEqual(["Grudzień 2026", "Listopad 2026", "Październik 2026", "Czerwiec 2026", "Grudzień 2025"]);
    expect(screen.getByTestId("workout-card-h2")).toHaveTextContent("10wtNogi1 ćwiczenie · 0 serii · Siłownia Osiedlowa");
    await press("workout-card-h2");
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/workout/[id]", params: { id: "h2" } });
    await press("sort-toggle");
    expect(months()[0]).toBe("Grudzień 2025");
  });

  it("the workout in progress is one line that goes back to it", async () => {
    await renderThemed(<TrainingsScreen />);
    expect(screen.getByTestId("draft-card-h6")).toHaveTextContent("Push Aw toku, 0 seriiWróć");
  });
});
