// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PlanFormScreen } from "./PlanFormScreen";
import type { PlanDraft } from "../planDraft";

const data = vi.hoisted(() => ({
  createPlan: vi.fn((...args: [Record<string, unknown>]) => Promise.resolve(args.length)),
  updatePlan: vi.fn(),
  createPlanVersion: vi.fn(() => Promise.resolve({})),
  getPlanHistory: vi.fn(() => Promise.resolve([])),
  plans: [] as { id: string; currentVersion?: number }[],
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
  audience: "UNISEX",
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

  it("has no 'Publiczny plan' switch: community plans were removed (#403)", () => {
    render(<PlanFormScreen initialDraft={draft} onBack={noop} onSaved={noop} />);
    expect(screen.queryByText("Publiczny plan")).toBeNull();
  });

  it("hands the current unsaved form state to onCreateNewExercise", () => {
    const onCreate = vi.fn();
    render(<PlanFormScreen initialDraft={draft} onBack={noop} onSaved={noop} onCreateNewExercise={onCreate} />);

    fireEvent.change(screen.getByDisplayValue("Moj plan"), { target: { value: "Zmieniony" } });
    fireEvent.click(screen.getByText("Dodaj ćwiczenie"));
    fireEvent.click(screen.getByText("Dodaj nowe ćwiczenie"));

    expect(onCreate).toHaveBeenCalledWith({ ...draft, programName: "", name: "Zmieniony" });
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
    expect(screen.queryByText("⇄ Połącz w superserię z następnym")).toBeNull(); // no link buttons between rows (ADR 051)

    fireEvent.click(screen.getByTestId("plan-row-more-bench"));
    fireEvent.click(screen.getByTestId("plan-row-superset-link-bench"));
    expect(screen.getByText("Z czym połączyć Wyciskanie?")).toBeTruthy();
    expect(screen.queryByTestId("plan-superset-pick-bench")).toBeNull(); // not itself
    fireEvent.click(screen.getByTestId("plan-superset-pick-dbpress"));
    expect(screen.getByText("⇄ SUPERSERIA")).toBeTruthy();
    expect(screen.getByTestId("plan-superset-frame-0")).toBeTruthy();
    expect(screen.getByTestId("plan-item-superset-bench").textContent).toBe("A1");
    expect(screen.getByTestId("plan-item-superset-dbpress").textContent).toBe("A2");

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

  it("pairs with a non-adjacent exercise: the partner moves right after, and the menu unlinks", () => {
    render(<PlanFormScreen initialDraft={three} onBack={noop} onSaved={noop} />);
    fireEvent.click(screen.getByTestId("plan-row-more-bench"));
    fireEvent.click(screen.getByTestId("plan-row-superset-link-bench"));
    fireEvent.click(screen.getByTestId("plan-superset-pick-squat"));
    expect(screen.getByTestId("plan-item-superset-bench").textContent).toBe("A1");
    expect(screen.getByTestId("plan-item-superset-squat").textContent).toBe("A2");
    const names = screen.getAllByLabelText("Usuń ćwiczenie z planu").map((b) => b.closest("div")?.textContent ?? "");
    expect(names[0]).toContain("Wyciskanie");
    expect(names[1]).toContain("Przysiad");
    expect(names[2]).toContain("Wyciskanie hantli");

    fireEvent.click(screen.getByTestId("plan-row-more-squat"));
    expect(screen.queryByTestId("plan-row-superset-link-squat")).toBeNull();
    fireEvent.click(screen.getByTestId("plan-row-superset-unlink-squat"));
    expect(screen.queryByText("⇄ SUPERSERIA")).toBeNull();
  });

  it("removing one exercise of a pair drops the pair", async () => {
    render(<PlanFormScreen initialDraft={{ ...three, items: three.items.map((i, n) => (n < 2 ? { ...i, supersetGroup: "g1" } : i)) }} onBack={noop} onSaved={noop} />);
    expect(screen.getByText("⇄ SUPERSERIA")).toBeTruthy();
    fireEvent.click(screen.getAllByLabelText("Usuń ćwiczenie z planu")[0]);
    expect(screen.queryByText("⇄ SUPERSERIA")).toBeNull();
    expect(screen.queryByTestId("plan-item-superset-dbpress")).toBeNull();
  });
});

describe("PlanFormScreen plan versions (ADR 046)", () => {
  afterEach(() => {
    cleanup();
    data.plans = [];
    data.createPlanVersion.mockClear();
  });

  const plan = {
    id: "p1", name: "Moj plan", shortName: "MP", creatorUserId: "u1", isPublic: false, isFavorite: false, currentVersion: 2,
    items: [{ id: "i1", planId: "p1", exerciseId: "bench", orderInPlan: 0, exercise: { id: "bench", name: "Wyciskanie", muscleGroups: ["CHEST"] } }],
    createdAt: "", updatedAt: "",
  };

  it("an existing plan shows its version; a new plan shows none", () => {
    render(<PlanFormScreen editingPlan={plan as never} onBack={noop} onSaved={noop} />);
    expect(screen.getByTestId("plan-form-version").textContent).toBe("Wersja 2");
    cleanup();
    render(<PlanFormScreen initialDraft={draft} onBack={noop} onSaved={noop} />);
    expect(screen.queryByTestId("plan-form-version")).toBeNull();
  });

  it("the version follows the plan in the store after a new version", () => {
    data.plans = [{ id: "p1", currentVersion: 3 }];
    render(<PlanFormScreen editingPlan={plan as never} onBack={noop} onSaved={noop} />);
    expect(screen.getByTestId("plan-form-version").textContent).toBe("Wersja 3");
  });

  it("'Utwórz nową wersję' asks first and then creates the version", async () => {
    render(<PlanFormScreen editingPlan={plan as never} onBack={noop} onSaved={noop} />);
    fireEvent.click(screen.getByRole("button", { name: "Utwórz nową wersję" }));
    expect(screen.getByText("Nowa wersja zacznie się bez historii treningów. Poprzednie wersje zostaną w historii.")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Utwórz nową wersję" }).at(-1)!);
    await waitFor(() => expect(data.createPlanVersion).toHaveBeenCalledExactlyOnceWith("p1"));
  });

  it("is disabled while the form has unsaved changes", () => {
    render(<PlanFormScreen editingPlan={plan as never} onBack={noop} onSaved={noop} />);
    fireEvent.change(screen.getByDisplayValue("Moj plan"), { target: { value: "Zmieniony" } });
    expect((screen.getByRole("button", { name: "Utwórz nową wersję" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Najpierw zapisz zmiany")).toBeTruthy();
  });
});

describe("PlanFormScreen audience (ADR 060)", () => {
  afterEach(cleanup);

  it("every user picks 'Dla kogo' (Uniseks by default) and it is sent with the plan", async () => {
    render(<PlanFormScreen initialDraft={draft} onBack={noop} onSaved={noop} />);
    expect(screen.getByRole("button", { name: "Uniseks" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Kobieta" }));
    fireEvent.click(screen.getByText("Zapisz plan"));
    await waitFor(() => expect(data.createPlan).toHaveBeenCalled());
    expect(data.createPlan.mock.calls.at(-1)![0]).toMatchObject({ audience: "FEMALE" });
  });

  it("an existing plan shows its audience", () => {
    render(<PlanFormScreen editingPlan={{ id: "p9", name: "Plan", shortName: null, creatorUserId: "u1", audience: "MALE", items: [] } as never} onBack={noop} onSaved={noop} />);
    expect(screen.getByRole("button", { name: "Mężczyzna" }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("PlanFormScreen plan with days (ADR 065)", () => {
  beforeEach(() => data.createPlan.mockClear());
  afterEach(() => {
    cleanup();
    data.plans = [];
    data.createPlan.mockClear();
  });

  it("a plan name makes this a day: it joins the user's plan of that name, last, named '<plan> - <day>'", async () => {
    data.plans = [
      { id: "s1", name: "Split - Góra", creatorUserId: "", programId: "g", programName: "Split", dayName: "Góra", dayOrder: 0 },
    ] as never;
    render(<PlanFormScreen initialDraft={draft} onBack={noop} onSaved={noop} />);
    fireEvent.change(screen.getByLabelText("Plan z dniami"), { target: { value: "split" } });
    fireEvent.change(screen.getByLabelText("Nazwa dnia"), { target: { value: "Dół" } });
    expect(screen.getByText("Na liście: Split → Dół")).toBeTruthy();
    fireEvent.click(screen.getByText("Zapisz plan"));
    await waitFor(() => expect(data.createPlan).toHaveBeenCalledTimes(1));
    expect(data.createPlan.mock.calls[0]![0]).toEqual(
      expect.objectContaining({ name: "Split - Dół", programId: "g", programName: "Split", dayName: "Dół", dayOrder: 1 }),
    );
  });

  it("a new day joins at its plan's version (ADR 069): raised to the plan's version right after it is created", async () => {
    data.createPlanVersion.mockClear();
    data.createPlan.mockImplementationOnce(() => Promise.resolve({ id: "new", currentVersion: 1 } as never));
    data.plans = [
      { id: "s1", name: "Split - Góra", creatorUserId: "", programId: "g", programName: "Split", dayName: "Góra", dayOrder: 0, currentVersion: 3 },
    ] as never;
    render(<PlanFormScreen initialDraft={draft} onBack={noop} onSaved={noop} />);
    fireEvent.change(screen.getByLabelText("Plan z dniami"), { target: { value: "Split" } });
    fireEvent.change(screen.getByLabelText("Nazwa dnia"), { target: { value: "Dół" } });
    fireEvent.click(screen.getByText("Zapisz plan"));
    await waitFor(() => expect(data.createPlanVersion.mock.calls).toEqual([["new"], ["new"]]));
  });

  it("a day of a plan with days has no version of its own in the form (ADR 069)", () => {
    const day = { id: "s1", name: "Split - Góra", shortName: null, creatorUserId: "", programId: "g", programName: "Split", dayName: "Góra", dayOrder: 0, currentVersion: 2, items: [] };
    render(<PlanFormScreen editingPlan={day as never} onBack={noop} onSaved={noop} />);
    expect(screen.queryByTestId("plan-form-version")).toBeNull();
    expect(screen.queryByRole("button", { name: "Utwórz nową wersję" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Wersje" })).toBeNull();
  });

  it("a day needs its own name", async () => {
    render(<PlanFormScreen initialDraft={{ ...draft, programName: "FBW", name: "" }} onBack={noop} onSaved={noop} />);
    fireEvent.click(screen.getByText("Zapisz plan"));
    expect(await screen.findByText("Podaj nazwę dnia")).toBeTruthy();
    expect(data.createPlan).not.toHaveBeenCalled();
  });
});
