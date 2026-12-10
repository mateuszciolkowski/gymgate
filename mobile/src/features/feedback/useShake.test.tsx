import { act, renderHook } from "@testing-library/react-native";
import { AppState, Keyboard } from "react-native";
import { useShake } from "./useShake";

type Listener = (d: { x: number; y: number; z: number }) => void;
const mockListeners: Listener[] = [];
const mockRemove = jest.fn();
jest.mock(
  "expo-sensors",
  () => ({
    Accelerometer: {
      setUpdateInterval: jest.fn(),
      addListener: (l: Listener) => {
        mockListeners.push(l);
        return { remove: mockRemove };
      },
    },
  }),
  { virtual: true },
);

const emit = (x: number) => mockListeners.forEach((l) => l({ x, y: 0, z: 1 }));

describe("useShake (#145)", () => {
  let now = 1_000_000;
  beforeEach(() => {
    mockListeners.length = 0;
    mockRemove.mockClear();
    now = 1_000_000;
    jest.spyOn(Date, "now").mockImplementation(() => now);
    (AppState as { currentState: string }).currentState = "active";
    jest.spyOn(Keyboard, "isVisible").mockReturnValue(false);
  });
  afterEach(() => jest.restoreAllMocks());

  const shake = async () => {
    await act(async () => emit(2.6));
    now += 150;
    await act(async () => emit(-2.6));
  };

  it("fires on a shake, not on a resting phone, and debounces", async () => {
    const onShake = jest.fn();
    await renderHook(() => useShake(onShake, true));
    await act(async () => emit(0));
    expect(onShake).not.toHaveBeenCalled();
    await shake();
    expect(onShake).toHaveBeenCalledTimes(1);
    now += 200;
    await shake();
    expect(onShake).toHaveBeenCalledTimes(1);
    now += 2000;
    await shake();
    expect(onShake).toHaveBeenCalledTimes(2);
  });

  it("does not subscribe while disabled and unsubscribes when disabled", async () => {
    const onShake = jest.fn();
    const { rerender } = await renderHook<void, { on: boolean }>(({ on }) => useShake(onShake, on), { initialProps: { on: false } });
    expect(mockListeners).toHaveLength(0);
    await rerender({ on: true });
    expect(mockListeners).toHaveLength(1);
    await rerender({ on: false });
    expect(mockRemove).toHaveBeenCalled();
  });

  it("ignores shakes while the keyboard is up", async () => {
    jest.spyOn(Keyboard, "isVisible").mockReturnValue(true);
    const onShake = jest.fn();
    await renderHook(() => useShake(onShake, true));
    await shake();
    expect(onShake).not.toHaveBeenCalled();
  });

  it("does not listen while the app is in the background", async () => {
    (AppState as { currentState: string }).currentState = "background";
    await renderHook(() => useShake(jest.fn(), true));
    expect(mockListeners).toHaveLength(0);
  });
});
