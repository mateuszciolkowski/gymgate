import { act, renderHook } from "@testing-library/react-native";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useScreenAwake } from "./useScreenAwake";

jest.mock("expo-keep-awake", () => ({ activateKeepAwakeAsync: jest.fn(async () => {}), deactivateKeepAwake: jest.fn(async () => {}) }));

it("holds the screen only while active (#586)", async () => {
  const { rerender } = await renderHook(({ on }: { on: boolean }) => useScreenAwake(on), { initialProps: { on: false } });
  expect(activateKeepAwakeAsync).not.toHaveBeenCalled();
  await rerender({ on: true });
  expect(activateKeepAwakeAsync).toHaveBeenCalledTimes(1);
  expect(deactivateKeepAwake).not.toHaveBeenCalled();
  await rerender({ on: false });
  await act(async () => {});
  expect(deactivateKeepAwake).toHaveBeenCalledTimes(1);
});
