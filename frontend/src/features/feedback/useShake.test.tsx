// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { useShake } from "./useShake";

const G = 9.80665;
let now = 1_000_000;

const motion = (x: number) => {
  const e = new Event("devicemotion") as Event & { accelerationIncludingGravity: unknown };
  e.accelerationIncludingGravity = { x: x * G, y: 0, z: G };
  window.dispatchEvent(e);
};
const shake = () => {
  motion(2.6);
  now += 150;
  motion(-2.6);
};

beforeEach(() => {
  now = 1_000_000;
  vi.spyOn(Date, "now").mockImplementation(() => now);
  vi.stubGlobal("DeviceMotionEvent", class {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("useShake (#145)", () => {
  it("fires on a shake and ignores a resting device", () => {
    const onShake = vi.fn();
    renderHook(() => useShake(onShake, true));
    motion(0);
    expect(onShake).not.toHaveBeenCalled();
    shake();
    expect(onShake).toHaveBeenCalledTimes(1);
  });

  it("does nothing while disabled", () => {
    const onShake = vi.fn();
    const { rerender } = renderHook(({ on }) => useShake(onShake, on), { initialProps: { on: false } });
    shake();
    expect(onShake).not.toHaveBeenCalled();
    rerender({ on: true });
    now += 5000;
    shake();
    expect(onShake).toHaveBeenCalledTimes(1);
  });

  it("stays silent where the sensor needs a permission prompt (iOS)", () => {
    vi.stubGlobal("DeviceMotionEvent", Object.assign(class {}, { requestPermission: () => Promise.resolve("granted") }));
    const onShake = vi.fn();
    renderHook(() => useShake(onShake, true));
    shake();
    expect(onShake).not.toHaveBeenCalled();
  });

  it("stays silent without DeviceMotionEvent (desktop)", () => {
    vi.stubGlobal("DeviceMotionEvent", undefined);
    const onShake = vi.fn();
    renderHook(() => useShake(onShake, true));
    shake();
    expect(onShake).not.toHaveBeenCalled();
  });

  it("ignores shakes while a text field has focus", () => {
    const input = document.createElement("textarea");
    document.body.appendChild(input);
    input.focus();
    const onShake = vi.fn();
    renderHook(() => useShake(onShake, true));
    shake();
    expect(onShake).not.toHaveBeenCalled();
  });
});
