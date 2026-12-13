// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SetEditor } from "./SetEditor";
import { MAX_REPEATS } from "./StepButtons";

describe("set −/+ buttons (#207)", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.useRealTimers();
  });

  const renderDraft = (onConfirm = vi.fn()) =>
    render(<SetEditor setNumber={1} defaultWeight="60" defaultReps="8" onConfirm={onConfirm} onCancel={vi.fn()} />);

  it("a tap steps the weight by 2,5 kg and reps by 1; the result is saved", () => {
    const onConfirm = vi.fn();
    renderDraft(onConfirm);
    fireEvent.click(screen.getByRole("button", { name: "Zwiększ ciężar o 2,5 kg" }));
    fireEvent.click(screen.getByRole("button", { name: "Zmniejsz powtórzenia o 1" }));
    expect((screen.getByLabelText("Ciężar (kg)") as HTMLInputElement).value).toBe("62,5");
    fireEvent.click(screen.getByRole("button", { name: "Zapisz serię" }));
    expect(onConfirm).toHaveBeenCalledWith(62.5, 7);
  });

  it("uses the weight step from the settings", () => {
    localStorage.setItem("gymgate-weight-step", "5");
    renderDraft();
    fireEvent.click(screen.getByRole("button", { name: "Zmniejsz ciężar o 5 kg" }));
    expect((screen.getByLabelText("Ciężar (kg)") as HTMLInputElement).value).toBe("55");
  });

  it("holding repeats, and the click after a hold does not add one more", () => {
    vi.useFakeTimers();
    renderDraft();
    const plus = screen.getByRole("button", { name: "Zwiększ ciężar o 2,5 kg" });
    fireEvent.pointerDown(plus);
    act(() => vi.advanceTimersByTime(400 + 200));
    fireEvent.pointerUp(plus);
    fireEvent.click(plus);
    expect((screen.getByLabelText("Ciężar (kg)") as HTMLInputElement).value).toBe("67,5");
  });

  it("stops when the finger is lifted elsewhere, and never runs on by itself", () => {
    vi.useFakeTimers();
    renderDraft();
    const plus = screen.getByRole("button", { name: "Zwiększ ciężar o 2,5 kg" });
    const weight = () => (screen.getByLabelText("Ciężar (kg)") as HTMLInputElement).value;
    fireEvent.pointerDown(plus);
    act(() => vi.advanceTimersByTime(400 + 200));
    fireEvent.pointerUp(window);
    act(() => vi.advanceTimersByTime(2000));
    expect(weight()).toBe("67,5");
    fireEvent.pointerDown(plus);
    act(() => vi.advanceTimersByTime(60_000));
    expect(weight()).toBe(String(67.5 + 2.5 * (1 + MAX_REPEATS)).replace(".", ","));
  });
});
