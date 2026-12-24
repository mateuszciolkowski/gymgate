// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { UndoToast } from "@/features/workouts/components/workout-detail/UndoToast";
import { StaleWorkoutDialog } from "@/components/app/StaleWorkoutDialog";
import { ThemePicker } from "@/features/menu/components/ThemePicker";
import { ExerciseSelectionModal } from "@/features/exercises/components/ExerciseSelectionModal";
import type { Workout } from "@/types";

vi.mock("@/features/exercises/components/ExerciseList", () => ({ ExerciseList: () => <button>Przysiad</button> }));

const workout = { id: "w1", status: "DRAFT", createdAt: "2026-12-15T10:00:00.000Z", updatedAt: "2026-12-15T10:00:00.000Z", items: [] } as unknown as Workout;
const dialogs: [string, (onClose: () => void) => React.ReactElement][] = [
  ["Wybierz ćwiczenie", (onClose) => <ExerciseSelectionModal onClose={onClose} onSelectExercise={() => {}} existingExerciseIds={[]} />],
  ["Trening się skończył?", (onClose) => <StaleWorkoutDialog workout={workout} onDismiss={onClose} onComplete={() => {}} />],
  ["Wybierz motyw", (onClose) => <ThemePicker theme="dark" setTheme={() => {}} followSystem={false} setFollowSystem={() => {}} onClose={onClose} />],
];

describe.each(dialogs)("dialog %s", (name, dialog) => {
  afterEach(cleanup);

  it("takes the focus, keeps Tab inside, closes on Escape and gives the focus back", () => {
    const onClose = vi.fn();
    const ui = (open: boolean) => (
      <>
        <button>trigger</button>
        {open && dialog(onClose)}
      </>
    );
    const { rerender } = render(ui(false));
    const trigger = screen.getByText("trigger");
    trigger.focus();
    rerender(ui(true));
    const panel = screen.getByRole("dialog", { name });
    expect(document.activeElement).toBe(panel);
    fireEvent.keyDown(panel, { key: "Tab", shiftKey: true });
    const last = document.activeElement!;
    expect(last).not.toBe(panel);
    expect(panel.contains(last)).toBe(true);
    fireEvent.keyDown(last, { key: "Tab" });
    expect(panel.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(last);
    fireEvent.keyDown(panel, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    rerender(ui(false));
    expect(document.activeElement).toBe(trigger);
  });
});

describe("windows opened inside a screen cover the phone, not the content of that screen", () => {
  afterEach(cleanup);

  it("the exercise picker and the undo message hang in the body", () => {
    const { container } = render(
      <div className="screen-enter">
        <ExerciseSelectionModal onClose={() => {}} onSelectExercise={() => {}} existingExerciseIds={[]} />
        <UndoToast message="Usunięto dzień" onUndo={() => {}} />
      </div>,
    );
    for (const id of ["exercise-picker", "undo-toast"]) {
      const el = screen.getByTestId(id);
      expect(container.contains(el)).toBe(false);
      expect(el.className).toContain("fixed");
    }
  });

  it("a tap inside the picker does not reach the screen behind it", () => {
    const behind = vi.fn();
    render(
      <div onClick={behind}>
        <ExerciseSelectionModal onClose={() => {}} onSelectExercise={() => {}} existingExerciseIds={[]} />
      </div>,
    );
    fireEvent.click(screen.getByText("Przysiad"));
    fireEvent.click(screen.getByTestId("exercise-picker"));
    expect(behind).not.toHaveBeenCalled();
  });

  it("the entry animation of a screen leaves no transform behind", () => {
    const rule = /\.screen-enter \{[^}]*\}/.exec(readFileSync("src/index.css", "utf8"))![0];
    expect(rule).not.toMatch(/forwards|both/);
  });
});
