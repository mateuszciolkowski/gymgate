// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { showToast } from "@/utils/toast";
import { ToastHost } from "./ToastHost";

describe("ToastHost (#208)", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("shows a message from showToast in a polite live region and hides it after 4 s", () => {
    vi.useFakeTimers();
    render(<ToastHost />);
    act(() => showToast("Nie udało się usunąć planu"));
    expect(screen.getByRole("status").textContent).toBe("Nie udało się usunąć planu");
    act(() => vi.advanceTimersByTime(4000));
    expect(screen.queryByTestId("toast")).toBeNull();
  });
});
