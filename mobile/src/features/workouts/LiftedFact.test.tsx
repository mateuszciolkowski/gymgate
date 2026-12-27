import { fireEvent, screen } from "@testing-library/react-native";
import { renderThemed } from "@/ui/testUtils";
import { LiftedFact } from "./LiftedFact";

const workout = (weight: string) => [{ status: "COMPLETED", workoutDate: "2026-12-26T12:00:00", items: [{ exercise: { name: "Przysiad" }, sets: [{ weight, repetitions: 10 }] }] }];

describe("LiftedFact (ADR 120)", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 29, 12) });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it("one sentence; a tap shows the kilograms against the same thing", async () => {
    await renderThemed(<LiftedFact workouts={workout("20")} unit="kg" />);
    expect(screen.getByText(/^Udało się podnieść/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId("lifted-fact"));
    expect(screen.getByText("Ostatnie 7 dni")).toBeTruthy();
    expect(screen.getByText("200\u00a0kg")).toBeTruthy();
  });

  it("only every fourth day", async () => {
    jest.setSystemTime(new Date(2026, 11, 30, 12));
    await renderThemed(<LiftedFact workouts={workout("20")} unit="kg" />);
    expect(screen.queryByTestId("lifted-fact")).toBeNull();
  });

  it("nothing without lifted weight", async () => {
    await renderThemed(<LiftedFact workouts={workout("0")} unit="kg" />);
    expect(screen.queryByTestId("lifted-fact")).toBeNull();
  });
});
