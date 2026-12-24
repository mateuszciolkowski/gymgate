import { fireEvent, screen } from "@testing-library/react-native";
import { renderThemed } from "@/ui/testUtils";
import fixture from "../../../../shared/parity/historyFilter.json";
import { TrainingsScreen } from "./TrainingsScreen";

jest.mock("@shopify/flash-list", () => {
  const { FlatList } = jest.requireActual("react-native");
  // Every row at once: the test list has no height to fill.
  return { FlashList: (props: object) => <FlatList initialNumToRender={50} {...props} /> };
});
const mockRouter = { push: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useIsFocused: () => true }));
jest.mock("@/providers", () => ({ useDb: () => ({ userId: "u1" }) }));
const mockData = {
  workouts: fixture.workouts.map((w) => ({ ...w, items: w.items.map((i) => ({ ...i, sets: [] })) })),
  plans: [{ id: "planA", name: "Push / Pull" }],
  goals: null as { week: number; goal: number }[] | null,
};
jest.mock("./queries", () => ({
  useTrainings: () => ({ workouts: mockData.workouts, goals: mockData.goals, builtinPlans: [] }),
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
    expect(screen.getByLabelText("Filtruj, ustawione: 2")).toBeOnTheScreen();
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
    const months = () => screen.getAllByRole("header").map((h) => h.props.children).filter(Array.isArray).map((c) => c[0]);
    expect(months()).toEqual(["Grudzień 2026", "Listopad 2026", "Październik 2026", "Czerwiec 2026", "Grudzień 2025"]);
    expect(screen.getByTestId("workout-card-h2")).toHaveTextContent("10wtNogi1 ćwiczenie · 0 seriiSiłownia Osiedlowa");
    await press("workout-card-h2");
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/workout/[id]", params: { id: "h2" } });
    await press("sort-toggle");
    expect(months()[0]).toBe("Grudzień 2025");
  });

  it("a week shows its goal result and a workout its records; a filtered list has no results (ADR 093)", async () => {
    const all = mockData.workouts;
    const day = (id: string, date: string, weight: string) => ({ ...all[0]!, id, workoutDate: `${date}T10:00:00.000Z`, items: [{ ...all[0]!.items[0]!, sets: [{ weight, repetitions: 5 }] }] });
    mockData.workouts = [day("a", "2026-12-18", "65"), day("b", "2026-12-15", "60"), day("c", "2026-12-08", "60")] as unknown as typeof all;
    mockData.goals = [{ week: 0, goal: 2 }];
    try {
      await renderThemed(<TrainingsScreen />);
      const weeks = () => screen.getAllByTestId("history-week");
      expect(weeks()[0]).toHaveTextContent("Ten tydzień2 z 2, cel zrobiony");
      expect(weeks()[1]).toHaveTextContent("7–13 grudnia1 z 2");
      expect(screen.getAllByTestId("workout-records")).toHaveLength(1);
      expect(screen.getByTestId("workout-card-a")).toHaveTextContent(/1 rekord/);
      expect(screen.getAllByTestId("workout-record-names")).toHaveLength(1);
      expect(screen.getByTestId("workout-record-names")).toHaveTextContent(all[0]!.items[0]!.exercise.name);
      await press("history-filters-toggle");
      await press("history-period-month");
      expect(weeks()[0]).toHaveTextContent("Ten tydzień");
    } finally {
      mockData.workouts = all;
      mockData.goals = null;
    }
  });

  it("the workout in progress is one line that goes back to it", async () => {
    await renderThemed(<TrainingsScreen />);
    expect(screen.getByTestId("draft-card-h6")).toHaveTextContent("Push Aw toku, 0 seriiWróć");
  });
});
