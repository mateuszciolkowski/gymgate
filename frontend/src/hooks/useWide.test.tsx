// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useWide } from "./useWide";

describe("useWide", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is the phone layout where matchMedia is missing", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(renderHook(() => useWide()).result.current).toBe(false);
  });

  it("follows the window while it is resized", () => {
    let change = () => {};
    const q = { matches: true, addEventListener: (_: string, f: () => void) => void (change = f), removeEventListener: vi.fn() };
    vi.stubGlobal("matchMedia", () => q);
    const { result, unmount } = renderHook(() => useWide());
    expect(result.current).toBe(true);
    q.matches = false;
    act(() => change());
    expect(result.current).toBe(false);
    unmount();
    expect(q.removeEventListener).toHaveBeenCalled();
  });
});
