import { useState } from "react";
import { Keyboard, Text } from "react-native";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { renderThemed } from "@/ui/testUtils";
import { NumPadProvider } from "./NumPad";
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

  it("a bodyweight exercise names the weight as the added load; 0 kg is saved (ADR 039)", async () => {
    const onConfirm = jest.fn();
    await renderThemed(<SetEditor setNumber={1} initialWeight="0" initialReps="8" testIDPrefix="set" bodyweight onConfirm={onConfirm} onCancel={jest.fn()} />);
    expect(screen.getByText("+ obciążenie (kg)")).toBeOnTheScreen();
    expect(screen.getByLabelText("+ obciążenie (kg)").props.value).toBe("0");
    await fireEvent.press(screen.getByRole("button", { name: "Zapisz serię" }));
    expect(onConfirm).toHaveBeenCalledWith(0, 8);
  });
});

describe("SetEditor −/+ buttons (#207)", () => {
  afterEach(() => {
    setProgressionStore(null);
    jest.useRealTimers();
  });

  it("a tap steps the weight by 2,5 kg and reps by 1; the result is saved", async () => {
    const onConfirm = jest.fn();
    await renderThemed(<SetEditor setNumber={1} initialWeight="60" initialReps="8" testIDPrefix="set" onConfirm={onConfirm} onCancel={jest.fn()} />);
    await fireEvent.press(screen.getByRole("button", { name: "Zwiększ ciężar o 2,5 kg" }));
    await fireEvent.press(screen.getByRole("button", { name: "Zmniejsz powtórzenia o 1" }));
    expect(screen.getByLabelText("Ciężar (kg)").props.value).toBe("62,5");
    await fireEvent.press(screen.getByRole("button", { name: "Zapisz serię" }));
    expect(onConfirm).toHaveBeenCalledWith(62.5, 7);
  });

  it("uses the weight step from the settings", async () => {
    setProgressionStore({ getItemSync: (k) => (k === "gymgate-weight-step" ? "5" : null), setItemSync: () => {} });
    await renderThemed(<SetEditor setNumber={1} initialWeight="60" initialReps="8" testIDPrefix="set" onConfirm={jest.fn()} onCancel={jest.fn()} />);
    await fireEvent.press(screen.getByRole("button", { name: "Zmniejsz ciężar o 5 kg" }));
    expect(screen.getByLabelText("Ciężar (kg)").props.value).toBe("55");
  });

  it("holding repeats until released", async () => {
    await renderThemed(<SetEditor setNumber={1} initialWeight="60" initialReps="8" testIDPrefix="set" onConfirm={jest.fn()} onCancel={jest.fn()} />);
    jest.useFakeTimers();
    const plus = screen.getByTestId("set-weight-step-plus");
    await fireEvent(plus, "longPress");
    await act(() => jest.advanceTimersByTime(200));
    await fireEvent(plus, "pressOut");
    await act(() => jest.advanceTimersByTime(500));
    expect(screen.getByLabelText("Ciężar (kg)").props.value).toBe("67,5");
  });

  it("a hold without a release stops by itself", async () => {
    await renderThemed(<SetEditor setNumber={1} initialWeight="60" initialReps="8" testIDPrefix="set" onConfirm={jest.fn()} onCancel={jest.fn()} />);
    jest.useFakeTimers();
    await fireEvent(screen.getByTestId("set-weight-step-plus"), "longPress");
    await act(() => jest.advanceTimersByTime(60_000));
    expect(screen.getByLabelText("Ciężar (kg)").props.value).toBe(String(60 + 2.5 * (1 + 30)).replace(".", ","));
  });
});

describe("number pad of the set editor (#262)", () => {
  const editor = (screenPath: string, onConfirm = jest.fn()) => (
    <NumPadProvider screen={screenPath}>
      <SetEditor setNumber={1} initialWeight="60" initialReps="8" testIDPrefix="set" onConfirm={onConfirm} onCancel={jest.fn()} />
    </NumPadProvider>
  );
  const tap = async (...names: string[]) => {
    for (const name of names) await fireEvent.press(screen.getByRole("button", { name }));
  };

  it("replaces the system keyboard; the first digit replaces the value, backspace removes one", async () => {
    const onConfirm = jest.fn();
    await renderThemed(editor("/workout/1", onConfirm));
    expect(screen.getByLabelText("Ciężar (kg)").props.showSoftInputOnFocus).toBe(false);
    await fireEvent(screen.getByLabelText("Ciężar (kg)"), "focus");
    await tap("7", "2", "Przecinek", "Przecinek", "5", "0", "Usuń cyfrę");
    expect(screen.getByLabelText("Ciężar (kg)").props.value).toBe("72,5");
    await fireEvent(screen.getByLabelText("Ciężar (kg)"), "blur");
    await fireEvent(screen.getByLabelText("Powtórzenia"), "focus");
    expect(screen.queryByRole("button", { name: "Przecinek" })).toBeNull();
    await tap("1", "0", "Zapisz serię");
    expect(onConfirm).toHaveBeenCalledWith(72.5, 10);
  });

  it("closes when the field loses focus and lets go of the focus when the screen changes", async () => {
    function App() {
      const [path, setPath] = useState("/workout/1");
      return (
        <>
          {editor(path)}
          <Text onPress={() => setPath("/stats")}>Statystyki</Text>
        </>
      );
    }
    await renderThemed(<App />);
    await fireEvent(screen.getByLabelText("Ciężar (kg)"), "focus");
    expect(screen.getByTestId("num-pad")).toBeOnTheScreen();
    await fireEvent(screen.getByLabelText("Ciężar (kg)"), "blur");
    expect(screen.queryByTestId("num-pad")).toBeNull();
    await fireEvent(screen.getByLabelText("Ciężar (kg)"), "focus");
    expect(screen.getByTestId("num-pad")).toBeOnTheScreen();
    const dismiss = jest.spyOn(Keyboard, "dismiss");
    await fireEvent.press(screen.getByText("Statystyki"));
    expect(dismiss).toHaveBeenCalledTimes(1);
  });
});

describe("SetEditor with last time's weight as a hint (ADR 076)", () => {
  const show = (over: object = {}) => {
    const onConfirm = jest.fn();
    return renderThemed(<SetEditor setNumber={1} initialWeight="" initialReps="8" testIDPrefix="set" hint={{ weight: "67.5", reps: "8" }} onConfirm={onConfirm} onCancel={jest.fn()} {...over} />).then(() => onConfirm);
  };
  it("the grey weight is never saved by itself; + counts from it", async () => {
    const onConfirm = await show();
    expect(screen.getByLabelText("Ciężar (kg)").props).toMatchObject({ value: "", placeholder: "67,5" });
    await fireEvent.press(screen.getByRole("button", { name: "Zapisz serię" }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText("Wpisz ciężar. Szare 67,5 kg to wynik z ostatniego razu.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Zwiększ ciężar o 2,5 kg" }));
    await fireEvent.press(screen.getByRole("button", { name: "Zapisz serię" }));
    expect(onConfirm).toHaveBeenCalledWith(70, 8);
  });
  it("a last weight of 0 (bodyweight) is no hint: empty saves 0 as before", async () => {
    const onConfirm = await show({ hint: { weight: "0", reps: "8" } });
    expect(screen.queryByTestId("set-hint")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Zapisz serię" }));
    expect(onConfirm).toHaveBeenCalledWith(0, 8);
  });
});
