import { fireEvent, screen } from "@testing-library/react-native";
import { renderThemed } from "@/ui/testUtils";
import { LiftedFact } from "./LiftedFact";

const fact = { kg: 200, thing: "washer", period: "Ostatnie 7 dni", text: "Udało się podnieść tyle, ile ważą 2 pralki" } as const;

describe("LiftedFact (ADR 120)", () => {
  it("one sentence; a tap shows the kilograms against the same thing", async () => {
    await renderThemed(<LiftedFact fact={fact} unit="kg" />);
    expect(screen.getByText(/^Udało się podnieść/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId("lifted-fact"));
    expect(screen.getAllByText("Ostatnie 7 dni")).toHaveLength(2);
    expect(screen.getByText("Podniesione kilogramy")).toBeTruthy();
  });
});
