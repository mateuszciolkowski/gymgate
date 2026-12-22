import { useState } from "react";
import { Alert, Pressable, Text, TextInput } from "react-native";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderThemed } from "./testUtils";
import { useFormDirty } from "./useFormDirty";
import { useLeaveGuard } from "./useLeaveGuard";

type PreventCallback = (o: { repeat: () => void }) => void;
const mockPrevent: { active: boolean; callback: PreventCallback | null } = { active: false, callback: null };
jest.mock("expo-router", () => ({
  usePreventRemove: (active: boolean, callback: PreventCallback) => {
    mockPrevent.active = active;
    mockPrevent.callback = callback;
  },
}));

function Form({ onSaved, save }: { onSaved?: () => void; save?: () => boolean }) {
  const [name, setName] = useState("Push");
  const { isDirty, markSaved, dirtyRef } = useFormDirty({ name: "Push" }, { name });
  useLeaveGuard(dirtyRef, isDirty, { save });
  return (
    <>
      <TextInput testID="name" value={name} onChangeText={setName} />
      <Pressable testID="save" disabled={!isDirty} onPress={() => { markSaved(); onSaved?.(); }}>
        <Text>Zapisz</Text>
      </Pressable>
    </>
  );
}

describe("useFormDirty and useLeaveGuard (#330)", () => {
  afterEach(() => jest.restoreAllMocks());

  it("is clean at the start, dirty after a change, clean again when changed back or saved", async () => {
    await renderThemed(<Form />);
    expect(screen.getByTestId("save")).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId("name"), "Pull");
    expect(screen.getByTestId("save")).toBeEnabled();
    expect(mockPrevent.active).toBe(true);
    await fireEvent.changeText(screen.getByTestId("name"), " Push ");
    expect(screen.getByTestId("save")).toBeDisabled();
    expect(mockPrevent.active).toBe(false);
    await fireEvent.changeText(screen.getByTestId("name"), "Pull");
    await fireEvent.press(screen.getByTestId("save"));
    expect(screen.getByTestId("save")).toBeDisabled();
    expect(mockPrevent.active).toBe(false);
  });

  it("asks before leaving: Zostań stays, Wyjdź carries on with the navigation", async () => {
    const alert = jest.spyOn(Alert, "alert");
    await renderThemed(<Form />);
    await fireEvent.changeText(screen.getByTestId("name"), "Pull");
    const repeat = jest.fn();

    await act(async () => mockPrevent.callback?.({ repeat }));
    const [title, message, buttons] = alert.mock.calls[0]!;
    expect([title, message]).toEqual(["Niezapisane zmiany", "Wyjść bez zapisywania? Wpisane dane przepadną."]);
    await act(async () => buttons!.find((b) => b.text === "Zostań")!.onPress!());
    expect(repeat).not.toHaveBeenCalled();

    await act(async () => mockPrevent.callback?.({ repeat }));
    await act(async () => alert.mock.calls[1]![2]!.find((b) => b.text === "Wyjdź")!.onPress!());
    expect(repeat).toHaveBeenCalledTimes(1);
  });

  it("'Zapisz i wyjdź' saves and leaves; a failed save stays", async () => {
    const alert = jest.spyOn(Alert, "alert");
    const save = jest.fn(() => false);
    const repeat = jest.fn();
    await renderThemed(<Form save={save} />);
    await fireEvent.changeText(screen.getByTestId("name"), "Pull");
    const answer = async (call: number) => {
      await act(async () => mockPrevent.callback?.({ repeat }));
      await act(async () => alert.mock.calls[call]![2]!.find((b) => b.text === "Zapisz i wyjdź")!.onPress!());
    };
    await answer(0);
    expect([save.mock.calls.length, repeat.mock.calls.length]).toEqual([1, 0]);
    save.mockReturnValue(true);
    await answer(1);
    expect([save.mock.calls.length, repeat.mock.calls.length]).toEqual([2, 1]);
  });

  it("does not ask for a leave right after a save", async () => {
    const alert = jest.spyOn(Alert, "alert");
    const repeat = jest.fn();
    await renderThemed(<Form onSaved={() => mockPrevent.callback?.({ repeat })} />);
    await fireEvent.changeText(screen.getByTestId("name"), "Pull");
    await fireEvent.press(screen.getByTestId("save"));
    expect(alert).not.toHaveBeenCalled();
    expect(repeat).toHaveBeenCalledTimes(1);
  });
});
