// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useUndoableSetDelete } from "./useUndoableSetDelete";

describe("useUndoableSetDelete", () => {
  it("commits the pending delete when the page is hidden (a closed PWA never unmounts)", () => {
    const commit = vi.fn();
    const { result } = renderHook(() => useUndoableSetDelete(commit));
    act(() => result.current.request("item1", "set1"));
    expect(commit).not.toHaveBeenCalled();
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(commit).toHaveBeenCalledExactlyOnceWith("item1", "set1");
    expect(result.current.pending).toBeNull();
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  });
});
