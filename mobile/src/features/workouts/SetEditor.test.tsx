import { useState } from "react";
import { BackHandler, Keyboard, Text } from "react-native";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { renderThemed } from "@/ui/testUtils";
import { NumPadProvider, useShownPanel } from "./NumPad";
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

  it("an empty weight is asked for, not saved as 0 kg; a typed 0 is saved (ADR 091)", async () => {
    const onConfirm = jest.fn();
    await renderThemed(<SetEditor setNumber={1} initialWeight="" initialReps="1" testIDPrefix="set" onConfirm={onConfirm} onCancel={jest.fn()} />);
    await fireEvent.press(screen.getByRole("button", { name: "Zapisz serię" }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText("Wpisz ciężar. Jeśli bez obciążenia, wpisz 0")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Ciężar (kg)"), "0");
    await fireEvent.press(screen.getByRole("button", { name: "Zapisz serię" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith(0, 1);
  });

  it("a bodyweight exercise saves without an added load", async () => {
    const onConfirm = jest.fn();
    await renderThemed(<SetEditor setNumber={1} initialWeight="" initialReps="12" testIDPrefix="set" bodyweight onConfirm={onConfirm} onCancel={jest.fn()} />);
    await fireEvent.press(screen.getByRole("button", { name: "Zapisz serię" }));
    expect(onConfirm).toHaveBeenCalledWith(0, 12);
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

  it("hands the screen the edited row and the measured height of the panel (#479)", async () => {
    const Probe = () => {
      const { editor: row, height } = useShownPanel();
      return <Text testID="shown">{`${!!row} ${height}`}</Text>;
    };
    const app = (open: boolean) => (
      <NumPadProvider screen="/workout/1">
        {open ? <SetEditor setNumber={1} initialWeight="50" initialReps="" testIDPrefix="set" onConfirm={jest.fn()} onCancel={jest.fn()} /> : null}
        <Probe />
      </NumPadProvider>
    );
    await renderThemed(app(true));
    const grow = (height: number) => fireEvent(screen.getByTestId("set-panel"), "layout", { nativeEvent: { layout: { height } } });
    await grow(560);
    expect(screen.getByTestId("shown")).toHaveTextContent("true 560");
    await fireEvent.press(screen.getByRole("button", { name: "Zapisz serię" }));
    expect(screen.getByText(/^Wpisz ciężar od 0/)).toBeOnTheScreen();
    await grow(588);
    expect(screen.getByTestId("shown")).toHaveTextContent("true 588");
  });

  it("the row in the list shows the values as they change; the digits stay with the last field after a blur", async () => {
    await renderThemed(editor("/workout/1"));
    const row = () => screen.getByTestId("set-row", { includeHiddenElements: true });
    expect(row()).toHaveTextContent("Seria 160kg ×8");
    await tap("7", "Przecinek", "5");
    await fireEvent(screen.getByLabelText("Powtórzenia"), "focus");
    await fireEvent(screen.getByLabelText("Powtórzenia"), "blur");
    await tap("9");
    expect(row()).toHaveTextContent("Seria 17,5kg ×9");
  });

  it("hides on another screen, comes back with the values, and Android back cancels", async () => {
    const onCancel = jest.fn();
    const backs: Parameters<typeof BackHandler.addEventListener>[1][] = [];
    jest.spyOn(BackHandler, "addEventListener").mockImplementation((_e, handler) => {
      backs.push(handler);
      return { remove: () => void backs.splice(backs.indexOf(handler), 1) };
    });
    function App() {
      const [path, setPath] = useState("/workout/1");
      return (
        <>
          <NumPadProvider screen={path}>
            <SetEditor setNumber={1} initialWeight="60" initialReps="8" testIDPrefix="set" onConfirm={jest.fn()} onCancel={onCancel} />
          </NumPadProvider>
          <Text onPress={() => setPath("/stats")}>Statystyki</Text>
          <Text onPress={() => setPath("/workout/1")}>Trening</Text>
        </>
      );
    }
    await renderThemed(<App />);
    await tap("7");
    const dismiss = jest.spyOn(Keyboard, "dismiss");
    await fireEvent.press(screen.getByText("Statystyki"));
    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("set-panel")).toBeNull();
    expect(backs).toHaveLength(0);
    await fireEvent.press(screen.getByText("Trening"));
    expect(screen.getByLabelText("Ciężar (kg)").props.value).toBe("7");
    await act(() => void backs.at(-1)!({} as never));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
