// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { WorkoutActionBar } from "./WorkoutActionBar";

describe("WorkoutActionBar (#206)", () => {
  it("active workout: sticky bar with both actions, hidden while a field has focus", () => {
    const onAdd = vi.fn();
    const onComplete = vi.fn();
    render(
      <>
        <input aria-label="pole" />
        <WorkoutActionBar isCompleted={false} isEditMode={false} onAddExercise={onAdd} onComplete={onComplete} />
      </>,
    );
    expect(screen.getByTestId("workout-action-bar").parentElement?.className).toContain("absolute bottom-0");
    // Laid over the content: MainLayout forwards a wheel over it to the content (#345).
    expect(screen.getByTestId("workout-action-bar").parentElement?.hasAttribute("data-forward-wheel")).toBe(true);
    fireEvent.click(screen.getByText("Dodaj ćwiczenie"));
    fireEvent.click(screen.getByText("Zakończ trening"));
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledTimes(1);

    act(() => screen.getByLabelText("pole").focus());
    expect(screen.queryByTestId("workout-action-bar")).toBeNull();
    act(() => screen.getByLabelText("pole").blur());
    expect(screen.getByTestId("workout-action-bar")).toBeTruthy();
  });

  // Safari sends no focusout for a field that is removed, e.g. the set editor closing after "Zapisz serię".
  it("comes back when the focused field is taken off the page (#509)", async () => {
    const bar = <WorkoutActionBar isCompleted={false} isEditMode={false} onAddExercise={vi.fn()} onComplete={vi.fn()} />;
    const { rerender } = render(<>{bar}<input aria-label="ciężar" /></>);
    act(() => screen.getByLabelText("ciężar").focus());
    expect(screen.queryByTestId("workout-action-bar")).toBeNull();
    rerender(<>{bar}</>);
    expect(await screen.findByTestId("workout-action-bar")).toBeTruthy();
  });

  it("completed workout: only 'Dodaj ćwiczenie' in edit mode, no bar", () => {
    const { rerender } = render(<WorkoutActionBar isCompleted isEditMode={false} onAddExercise={vi.fn()} onComplete={vi.fn()} />);
    expect(screen.queryByText("Dodaj ćwiczenie")).toBeNull();
    rerender(<WorkoutActionBar isCompleted isEditMode onAddExercise={vi.fn()} onComplete={vi.fn()} />);
    expect(screen.getByText("Dodaj ćwiczenie")).toBeTruthy();
    expect(screen.queryByTestId("workout-action-bar")).toBeNull();
  });
});
