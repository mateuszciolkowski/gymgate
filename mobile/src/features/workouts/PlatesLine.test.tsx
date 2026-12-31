import { fireEvent, screen } from "@testing-library/react-native";
import { renderThemed } from "@/ui/testUtils";
import { Plates, PlatesLine } from "./PlatesLine";
import { SetChoiceRow } from "./SetChoiceRow";

const row = (bar?: number) => (
  <SetChoiceRow
    setNumber={1}
    limit={3}
    last={{ weight: "60", reps: "8" }}
    tip={{ line: null, second: { label: "Spróbuj", more: "+2,5 kg", values: { weight: "62.5", reps: "6" } } }}
    onPick={jest.fn()}
    onOwn={jest.fn()}
    bar={bar}
  />
);

describe("plates for a barbell (ADR 153, 171)", () => {
  it("each button draws the plates of its own weight and says them", async () => {
    await renderThemed(row(20));
    expect(screen.getAllByTestId("plates-drawing").map((d) => d.props.testID)).toHaveLength(2);
    expect(screen.getByTestId("set-choice-suggested")).toHaveTextContent(/201,25$/);
    expect(screen.getByLabelText(/Spróbuj.*Na stronę: 20 \+ 1,25 kg/)).toBeTruthy();
  });

  it("nothing without a barbell or with the option off", async () => {
    await renderThemed(row());
    expect(screen.queryByTestId("plates-drawing")).toBeNull();
  });

  it("says what the plates cannot make", async () => {
    await renderThemed(<Plates weight={61} bar={20} />);
    expect(screen.getByTestId("plates-drawing")).toHaveTextContent("20brakuje 1 kg");
  });

  it("the bar is changed from the line", async () => {
    const onBar = jest.fn();
    await renderThemed(<PlatesLine exerciseName="Przysiady ze sztangą" bar={20} onBar={onBar} />);
    expect(screen.getByTestId("plates")).toHaveTextContent("Talerze na jedną stronę. Gryf 20 kg, zmień");
    await fireEvent.press(screen.getByTestId("plates"));
    await fireEvent.press(screen.getByTestId("bar-15"));
    expect(onBar).toHaveBeenCalledWith(15);
  });
});
