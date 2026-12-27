// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useScreenAwake } from "./useScreenAwake";

const release = vi.fn(async () => {});
const request = vi.fn(async () => ({ release }));
afterEach(() => {
  vi.clearAllMocks();
  Reflect.deleteProperty(navigator, "wakeLock");
});
const support = () => Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });

describe("useScreenAwake (#586)", () => {
  it("holds the screen while active, asks again when the page comes back, lets go at the end", async () => {
    support();
    const { rerender } = renderHook(({ on }) => useScreenAwake(on), { initialProps: { on: true } });
    await act(async () => {});
    expect(request).toHaveBeenCalledTimes(1);
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    expect(request).toHaveBeenCalledTimes(2);
    rerender({ on: false });
    expect(release).toHaveBeenCalled();
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("does nothing when inactive, unsupported or refused", async () => {
    renderHook(() => useScreenAwake(true));
    support();
    renderHook(() => useScreenAwake(false));
    expect(request).not.toHaveBeenCalled();
    request.mockRejectedValueOnce(new Error("battery"));
    renderHook(() => useScreenAwake(true));
    await act(async () => {});
    expect(request).toHaveBeenCalledTimes(1);
  });
});
