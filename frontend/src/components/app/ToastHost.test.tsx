// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { showRetryToast, showToast } from "@/utils/toast";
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

  it("a toast with „Ponów” runs the retry once and closes; it stays past 4 s", () => {
    vi.useFakeTimers();
    const retry = vi.fn();
    render(<ToastHost />);
    act(() => showRetryToast("Nie udało się usunąć planu", retry));
    act(() => vi.advanceTimersByTime(4000));
    act(() => fireEvent.click(screen.getByRole("button", { name: "Ponów" })));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("toast")).toBeNull();
  });

  it("a toast with an action hides itself after 8 s", () => {
    vi.useFakeTimers();
    render(<ToastHost />);
    act(() => showToast("Błąd", { label: "Ponów", onPress: () => {} }));
    act(() => vi.advanceTimersByTime(8000));
    expect(screen.queryByTestId("toast")).toBeNull();
  });
});
