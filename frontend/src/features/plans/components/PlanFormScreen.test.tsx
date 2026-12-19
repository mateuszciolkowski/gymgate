// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PlanFormScreen } from "./PlanFormScreen";
import type { PlanDraft } from "../planDraft";

const data = vi.hoisted(() => ({
  createPlan: vi.fn((...args: [Record<string, unknown>]) => Promise.resolve(args.length)),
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

describe("PlanFormScreen supersets (#341)", () => {
  afterEach(cleanup);
  const three: PlanDraft = {
    ...draft,
    items: [
      { exerciseId: "bench", name: "Wyciskanie", muscleGroups: ["CHEST"] },
      { exerciseId: "dbpress", name: "Wyciskanie hantli", muscleGroups: ["CHEST"] },
      { exerciseId: "squat", name: "Przysiad", muscleGroups: ["LEGS"] },
    ],
  };

  it("links two neighbours into one frame (A1/A2), sends supersetGroups, and unlinks with Rozłącz", async () => {
    render(<PlanFormScreen initialDraft={three} onBack={noop} onSaved={noop} />);
    expect(screen.queryByText("⇄ SUPERSERIA")).toBeNull();
    expect(screen.getAllByText("⇄ Połącz w superserię z następnym")).toHaveLength(2); // none after the last one

    fireEvent.click(screen.getByTestId("plan-superset-link-0"));
    expect(screen.getByText("⇄ SUPERSERIA")).toBeTruthy();
    expect(screen.getByTestId("plan-superset-frame-0")).toBeTruthy();
    expect(screen.getByTestId("plan-item-superset-bench").textContent).toBe("A1");
    expect(screen.getByTestId("plan-item-superset-dbpress").textContent).toBe("A2");
    expect(screen.queryByTestId("plan-superset-link-2")).toBeNull();

    fireEvent.click(screen.getByText("Zapisz plan"));
    await waitFor(() => expect(data.createPlan).toHaveBeenCalled());
    const sent = data.createPlan.mock.calls.at(-1)?.[0] as { supersetGroups: Record<string, string> };
    expect(Object.keys(sent.supersetGroups)).toEqual(["bench", "dbpress"]);
    expect(sent.supersetGroups.bench).toBe(sent.supersetGroups.dbpress);
    expect(sent.supersetGroups.bench).toBeTruthy();

    fireEvent.click(screen.getByText("Rozłącz"));
    expect(screen.queryByText("⇄ SUPERSERIA")).toBeNull();
    expect(screen.queryByTestId("plan-item-superset-bench")).toBeNull();
    const before = data.createPlan.mock.calls.length;
    fireEvent.click(screen.getByText("Zapisz plan"));
    await waitFor(() => expect(data.createPlan.mock.calls.length).toBeGreaterThan(before));
    expect((data.createPlan.mock.calls.at(-1)?.[0] as { supersetGroups: object }).supersetGroups).toEqual({});
  });

  it("removing one exercise of a pair drops the pair", async () => {
    render(<PlanFormScreen initialDraft={{ ...three, items: three.items.map((i, n) => (n < 2 ? { ...i, supersetGroup: "g1" } : i)) }} onBack={noop} onSaved={noop} />);
    expect(screen.getByText("⇄ SUPERSERIA")).toBeTruthy();
    fireEvent.click(screen.getAllByLabelText("Usuń ćwiczenie z planu")[0]);
    expect(screen.queryByText("⇄ SUPERSERIA")).toBeNull();
    expect(screen.queryByTestId("plan-item-superset-dbpress")).toBeNull();
  });
});
