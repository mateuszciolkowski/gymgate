// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PlanFormScreen } from "./PlanFormScreen";
import type { PlanDraft } from "../planDraft";

const data = vi.hoisted(() => ({
  createPlan: vi.fn(() => Promise.resolve()),
  updatePlan: vi.fn(),
  exercises: [
    { id: "bench", name: "Wyciskanie", muscleGroups: ["CHEST"], creatorUserId: null },
    { id: "dbpress", name: "Wyciskanie hantli", muscleGroups: ["CHEST"], creatorUserId: null },
  ],
}));
vi.mock("@/contexts/data", () => ({ useData: () => data }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { isAdmin: false } }) }));
// The real modal pulls in the whole exercise list; its "create new" button and one pick are enough here.
vi.mock("@/features/exercises", () => ({
  ExerciseSelectionModal: ({ onCreateNewExercise, onSelectExercise, title }: { onCreateNewExercise?: () => void; onSelectExercise: (id: string) => void; title?: string }) => (
    <>
      {title && <h2>{title}</h2>}
      <button onClick={onCreateNewExercise}>Dodaj nowe ćwiczenie</button>
      <button onClick={() => onSelectExercise("dbpress")}>Wybierz hantle</button>
    </>
  ),
}));

const draft: PlanDraft = {
  name: "Moj plan",
  shortName: "MP",
  isPublic: false,
  isGlobal: false,
  items: [{ exerciseId: "bench", name: "Wyciskanie", muscleGroups: ["CHEST"] }],
};

const noop = () => {};

describe("PlanFormScreen draft handling", () => {
  it("shows the body map of the plan and updates it when an exercise goes (#151)", () => {
    const { unmount } = render(<PlanFormScreen initialDraft={draft} onBack={noop} onSaved={noop} />);
    fireEvent.click(screen.getByText("Partie mięśni"));
    expect(screen.getByTestId("muscle-map").textContent).toContain("Klatka piersiowa 1");
    fireEvent.click(screen.getByLabelText("Usuń ćwiczenie z planu"));
    expect(screen.queryByText("Partie mięśni")).toBeNull();
    unmount();
  });

  it("restores the unsaved draft (name + exercises) when mounted with initialDraft", () => {
    render(<PlanFormScreen initialDraft={draft} onBack={noop} onSaved={noop} />);
    expect(screen.getByDisplayValue("Moj plan")).toBeTruthy();
    expect(screen.getByText("Wyciskanie")).toBeTruthy();
    expect(screen.getByText("Klatka")).toBeTruthy(); // main body part of the row (#304)
  });

  it("hands the current unsaved form state to onCreateNewExercise", () => {
    const onCreate = vi.fn();
    render(<PlanFormScreen initialDraft={draft} onBack={noop} onSaved={noop} onCreateNewExercise={onCreate} />);

    fireEvent.change(screen.getByDisplayValue("Moj plan"), { target: { value: "Zmieniony" } });
    fireEvent.click(screen.getByText("Dodaj ćwiczenie"));
    fireEvent.click(screen.getByText("Dodaj nowe ćwiczenie"));

    expect(onCreate).toHaveBeenCalledWith({ ...draft, name: "Zmieniony" });
  });
});

describe("PlanFormScreen alternatives (#295)", () => {
  afterEach(cleanup);

  it("adds an alternative, removes it, and always sends the alternatives map", async () => {
    render(<PlanFormScreen initialDraft={draft} onBack={noop} onSaved={noop} />);
    fireEvent.click(screen.getByText("+ Dodaj alternatywę"));
    expect(screen.getByRole("heading", { name: "Alternatywa dla: Wyciskanie" })).toBeTruthy();
    fireEvent.click(screen.getByText("Wybierz hantle"));
    expect(screen.getByText("Alternatywy (1/2)")).toBeTruthy();
    expect(screen.getByText("Wyciskanie hantli")).toBeTruthy();

    fireEvent.click(screen.getByText("Zapisz plan"));
    await waitFor(() => expect(data.createPlan).toHaveBeenCalledTimes(1));
    expect(data.createPlan.mock.calls[0]).toEqual([expect.objectContaining({ exerciseIds: ["bench"], alternatives: { bench: ["dbpress"] } })]);

    fireEvent.click(screen.getByLabelText("Usuń alternatywę Wyciskanie hantli"));
    expect(screen.queryByText("Wyciskanie hantli")).toBeNull();
    fireEvent.click(screen.getByText("Zapisz plan"));
    await waitFor(() => expect(data.createPlan).toHaveBeenCalledTimes(2));
    expect(data.createPlan.mock.calls[1]).toEqual([expect.objectContaining({ alternatives: { bench: [] } })]);
  });
});
