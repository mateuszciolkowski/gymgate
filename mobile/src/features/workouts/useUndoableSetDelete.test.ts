import { act, renderHook } from "@testing-library/react-native";
import { AppState } from "react-native";
import { useUndoableSetDelete } from "./useUndoableSetDelete";

describe("useUndoableSetDelete", () => {
  it("commits the pending delete when the app goes to the background (a killed app never unmounts)", async () => {
    let listener: (state: string) => void = () => {};
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, fn) => {
      listener = fn as (state: string) => void;
      return { remove: jest.fn() } as never;
    });
    const commit = jest.fn();
    const { result } = await renderHook(() => useUndoableSetDelete(commit));
    await act(async () => result.current.request({ id: "set1" }));
    expect(commit).not.toHaveBeenCalled();
    await act(async () => listener("background"));
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit).toHaveBeenCalledWith({ id: "set1" });
  });
});
