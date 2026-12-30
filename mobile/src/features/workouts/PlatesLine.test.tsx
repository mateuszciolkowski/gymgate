import { fireEvent, screen } from "@testing-library/react-native";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { renderThemed } from "@/ui/testUtils";
import { PlatesLine } from "./PlatesLine";

const squat = { id: "e1", name: "Przysiady ze sztangą" };

describe("plates for a barbell (#588, ADR 153)", () => {
  const device = new Map<string, string>();
  beforeEach(() => {
    device.clear();
    setProgressionStore({ getItemSync: (k) => device.get(k) ?? null, setItemSync: (k, v) => void device.set(k, v) });
  });
  afterEach(() => setProgressionStore(null));

  it("names the plates of one side; the bar is changed once and remembered", async () => {
    await renderThemed(<PlatesLine exercise={squat} weights={[85]} />);
    expect(screen.getByTestId("plates")).toHaveTextContent(/Na stronę: 20 \+ 10 \+ 2,5 kg/);
    await fireEvent.press(screen.getByTestId("plates"));
    await fireEvent.press(screen.getByTestId("bar-15"));
    expect(screen.getByTestId("plates")).toHaveTextContent(/Na stronę: 20 \+ 15 kgGryf 15 kg/);
    expect(device.get("barWeight:e1")).toBe("15");
  });

  it("two offered weights get a line each", async () => {
    await renderThemed(<PlatesLine exercise={squat} weights={[60, 62.5]} />);
    expect(screen.getByTestId("plates")).toHaveTextContent(/60 kg · Na stronę: 20 kg62,5 kg · Na stronę: 20 \+ 1,25 kg/);
  });
});
