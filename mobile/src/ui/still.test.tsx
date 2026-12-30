import { act, renderHook } from "@testing-library/react-native";
import { useStill } from "./still";

let mockChange: (e: { lowPowerMode: boolean }) => void = () => undefined;
jest.mock("expo", () => ({
  ...jest.requireActual("expo"),
  requireOptionalNativeModule: () => ({
    isLowPowerModeEnabledAsync: async () => true,
    addListener: (_: string, listener: typeof mockChange) => {
      mockChange = listener;
    },
  }),
}));

it("nothing moves while the phone saves energy, and it changes at once (ADR 161)", async () => {
  const { result } = await renderHook(() => useStill());
  await act(async () => undefined);
  expect(result.current).toBe(true);
  await act(async () => mockChange({ lowPowerMode: false }));
  expect(result.current).toBe(false);
  await act(async () => mockChange({ lowPowerMode: true }));
  expect(result.current).toBe(true);
});
