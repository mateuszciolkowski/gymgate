import { fireEvent, screen } from "@testing-library/react-native";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { renderThemed } from "@/ui/testUtils";
import { PlatesLine } from "./PlatesLine";

const squat = { id: "e1", name: "Przysiady ze sztangą" };

describe("plates for a barbell (#588, ADR 171)", () => {
  const device = new Map<string, string>();
  beforeEach(() => {
    device.clear();
    setProgressionStore({ getItemSync: (k) => device.get(k) ?? null, setItemSync: (k, v) => void device.set(k, v) });
  });
  afterEach(() => setProgressionStore(null));

  it("names the plates of one side; the bar is changed once and remembered", async () => {
    await renderThemed(<PlatesLine exercise={squat} weights={[85]} />);
    expect(screen.getByTestId("plates-label")).toHaveTextContent("20 + 10 + 2,5 kg na stronę");
    await fireEvent.press(screen.getByTestId("plates-bar"));
    await fireEvent.press(screen.getByTestId("bar-15"));
    expect(screen.getByTestId("plates-label")).toHaveTextContent("20 + 15 kg na stronę");
    expect(device.get("barWeight:e1")).toBe("15");
  });

  it("one barbell for two offered weights: a tap shows the other one", async () => {
    await renderThemed(<PlatesLine exercise={squat} weights={[60, 62.5]} />);
    expect(screen.getByTestId("plates-label")).toHaveTextContent("20 kg na stronę");
    await fireEvent.press(screen.getByTestId("plates-62.5"));
    expect(screen.getByTestId("plates-label")).toHaveTextContent("20 + 1,25 kg na stronę");
  });

  it("says what the plates cannot make", async () => {
    await renderThemed(<PlatesLine exercise={squat} weights={[61]} />);
    expect(screen.getByTestId("plates-label")).toHaveTextContent("20 kg na stronę, brakuje 1 kg");
  });
});
