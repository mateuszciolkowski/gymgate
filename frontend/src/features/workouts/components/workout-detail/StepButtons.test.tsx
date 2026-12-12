// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DraftSetRow } from "./DraftSetRow";

describe("set −/+ buttons (#207)", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.useRealTimers();
  });

  const renderDraft = (onConfirm = vi.fn()) =>
    render(<DraftSetRow setNumber={1} defaultWeight="60" defaultReps="8" onConfirm={onConfirm} onCancel={vi.fn()} />);

  it("a tap steps the weight by 2,5 kg and reps by 1; the result is saved", () => {
    const onConfirm = vi.fn();
    renderDraft(onConfirm);
    fireEvent.click(screen.getByRole("button", { name: "Zwiększ ciężar o 2,5 kg" }));
    fireEvent.click(screen.getByRole("button", { name: "Zmniejsz powtórzenia o 1" }));
    expect((screen.getByLabelText("Ciężar (kg)") as HTMLInputElement).value).toBe("62.5");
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
    expect((screen.getByLabelText("Ciężar (kg)") as HTMLInputElement).value).toBe("67.5");
  });
});
