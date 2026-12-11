import { fireEvent, screen } from "@testing-library/react-native";
import { renderThemed } from "@/ui/testUtils";
import { SetEditor } from "./SetEditor";

describe("SetEditor accessibility (#204)", () => {
  it("names the weight and reps inputs for screen readers", async () => {
    const onConfirm = jest.fn();
    await renderThemed(<SetEditor setNumber={1} initialWeight="50" initialReps="5" testIDPrefix="set" onConfirm={onConfirm} onCancel={jest.fn()} />);
    expect(screen.getByLabelText("Ciężar (kg)").props.value).toBe("50");
    await fireEvent.changeText(screen.getByLabelText("Powtórzenia"), "8");
    await fireEvent.press(screen.getByRole("button", { name: "Zapisz serię" }));
    expect(onConfirm).toHaveBeenCalledWith(50, 8);
  });
});
