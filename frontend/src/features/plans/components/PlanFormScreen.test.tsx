// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PlanFormScreen } from "./PlanFormScreen";
import type { PlanDraft } from "../planDraft";
import { PlanChangedError } from "@/utils/planChanged";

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
    fireEvent.click(screen.getByText("+ Alternatywa"));
    expect(screen.getByRole("heading", { name: "Alternatywa dla: Wyciskanie" })).toBeTruthy();
    fireEvent.click(screen.getByText("Wybierz hantle"));
    expect(screen.getByText("lub")).toBeTruthy();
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

  it("every user picks 'Dla kogo' (Dla każdego by default) and it is sent with the plan", async () => {
    render(<PlanFormScreen initialDraft={draft} onBack={noop} onSaved={noop} />);
    expect(screen.getByRole("button", { name: "Dla każdego" }).getAttribute("aria-pressed")).toBe("true");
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

describe("PlanFormScreen days of a plan (ADR 065, ADR 070)", () => {
  beforeEach(() => {
    data.createPlan.mockClear();
    data.updatePlan.mockClear();
  });
  afterEach(() => {
    cleanup();
    data.plans = [];
    data.createPlan.mockClear();
  });
  const split = { programId: "g", programName: "Split" };
  const góra = { id: "s1", name: "Split - Góra", shortName: null, creatorUserId: "", programId: "g", programName: "Split", dayName: "Góra", dayOrder: 0, items: [] };

  it("has no 'Plan z dniami' field: a plan with days is only made from 'Nowy plan'", () => {
    render(<PlanFormScreen initialDraft={draft} onBack={noop} onSaved={noop} />);
    expect(screen.queryByLabelText("Plan z dniami")).toBeNull();
    expect(screen.queryByText("Plan z dniami")).toBeNull();
    expect(screen.getByLabelText("Nazwa planu")).toBeTruthy();
  });

  it("a new day of a plan: 'Nazwa dnia', saved last in its plan as '<plan> - <day>'", async () => {
    data.plans = [góra, { ...góra, id: "s2", name: "Split - Dół", dayName: "Dół", dayOrder: 4 }] as never;
    render(<PlanFormScreen initialDraft={draft} newDayOf={split} onBack={noop} onSaved={noop} />);
    expect(screen.queryByLabelText("Plan z dniami")).toBeNull();
    fireEvent.change(screen.getByLabelText("Nazwa dnia"), { target: { value: "Barki" } });
    fireEvent.click(screen.getByText("Zapisz dzień"));
    await waitFor(() => expect(data.createPlan).toHaveBeenCalledTimes(1));
    expect(data.createPlan.mock.calls[0]![0]).toEqual(
      expect.objectContaining({ name: "Split - Barki", programId: "g", programName: "Split", dayName: "Barki", dayOrder: 5 }),
    );
  });

  it("the first day of a new plan has order 0", async () => {
    render(<PlanFormScreen initialDraft={{ ...draft, name: "A" }} newDayOf={{ programId: "new", programName: "FBW" }} onBack={noop} onSaved={noop} />);
    fireEvent.click(screen.getByText("Zapisz dzień"));
    await waitFor(() => expect(data.createPlan).toHaveBeenCalledTimes(1));
    expect(data.createPlan.mock.calls[0]![0]).toEqual(expect.objectContaining({ name: "FBW - A", programId: "new", programName: "FBW", dayName: "A", dayOrder: 0 }));
  });

  it("a day name already used in the plan is refused", async () => {
    data.plans = [góra] as never;
    render(<PlanFormScreen initialDraft={{ ...draft, name: "góra" }} newDayOf={split} onBack={noop} onSaved={noop} />);
    fireEvent.change(screen.getByLabelText("Nazwa dnia"), { target: { value: "Góra" } });
    fireEvent.click(screen.getByText("Zapisz dzień"));
    expect(await screen.findByText("Dwa dni mają tę samą nazwę")).toBeTruthy();
    expect(data.createPlan).not.toHaveBeenCalled();
  });

  it("editing a day renames the day and its row, keeping its plan and place", async () => {
    data.plans = [góra] as never;
    render(<PlanFormScreen editingPlan={{ ...góra, items: [{ id: "i", exerciseId: "bench", order: 0, exercise: { id: "bench", name: "Wyciskanie", muscleGroups: ["CHEST"] } }] } as never} onBack={noop} onSaved={noop} />);
    fireEvent.change(screen.getByLabelText("Nazwa dnia"), { target: { value: "Klatka" } });
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(data.updatePlan).toHaveBeenCalledTimes(1));
    const [id, sent, base] = data.updatePlan.mock.calls[0]!;
    expect([id, sent]).toEqual(["s1", expect.objectContaining({ name: "Split - Klatka", programId: "g", programName: "Split", dayName: "Klatka" })]);
    expect(sent).not.toHaveProperty("dayOrder"); // its place is not edited here, so a new order set elsewhere stays
    expect(base).toMatchObject({ id: "s1", dayName: "Góra" });
  });

  it("a plan renamed just before the form opened keeps its new name in the edited day", async () => {
    data.updatePlan.mockClear();
    data.plans = [{ ...góra, name: "Nowy - Góra", programName: "Nowy" }] as never;
    render(<PlanFormScreen editingPlan={{ ...góra, items: [{ id: "i", exerciseId: "bench", order: 0, exercise: { id: "bench", name: "Wyciskanie", muscleGroups: ["CHEST"] } }] } as never} onBack={noop} onSaved={noop} />);
    fireEvent.change(screen.getByLabelText("Nazwa dnia"), { target: { value: "Klatka" } });
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(data.updatePlan).toHaveBeenCalledTimes(1));
    expect(data.updatePlan.mock.calls[0]![1]).toMatchObject({ name: "Nowy - Klatka", programName: "Nowy" });
  });

  it("a new day joins at its plan's version (ADR 069): raised to the plan's version right after it is created", async () => {
    data.createPlanVersion.mockClear();
    data.createPlan.mockImplementationOnce(() => Promise.resolve({ id: "new", currentVersion: 1 } as never));
    data.plans = [{ ...góra, currentVersion: 3 }] as never;
    render(<PlanFormScreen initialDraft={draft} newDayOf={split} onBack={noop} onSaved={noop} />);
    fireEvent.change(screen.getByLabelText("Nazwa dnia"), { target: { value: "Dół" } });
    fireEvent.click(screen.getByText("Zapisz dzień"));
    await waitFor(() => expect(data.createPlanVersion.mock.calls).toEqual([["new"], ["new"]]));
  });

  it("a day of a plan with days has no version of its own in the form (ADR 069)", () => {
    render(<PlanFormScreen editingPlan={{ ...góra, currentVersion: 2 } as never} onBack={noop} onSaved={noop} />);
    expect(screen.queryByTestId("plan-form-version")).toBeNull();
    expect(screen.queryByRole("button", { name: "Utwórz nową wersję" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Wersje" })).toBeNull();
  });

  it("a day needs its own name", async () => {
    render(<PlanFormScreen initialDraft={{ ...draft, name: "" }} newDayOf={split} onBack={noop} onSaved={noop} />);
    fireEvent.click(screen.getByText("Zapisz dzień"));
    expect(await screen.findByText("Podaj nazwę dnia")).toBeTruthy();
    expect(data.createPlan).not.toHaveBeenCalled();
  });
});

describe("a plan changed while it is edited (ADR 182)", () => {
  afterEach(cleanup);
  const item = (id: string, orderInPlan: number) => ({ id: `i-${id}`, exerciseId: id, orderInPlan, exercise: { id, name: id === "bench" ? "Wyciskanie" : "Wyciskanie hantli", muscleGroups: ["CHEST"] } });
  const opened = { id: "p1", name: "Plan A", creatorUserId: "u", items: [item("bench", 0)], updatedAt: "2027-01-02T10:00:00.000Z" };
  const now = { ...opened, name: "Plan trenera", items: [item("bench", 0), item("dbpress", 1)], updatedAt: "2027-01-02T11:00:00.000Z" };

  const conflict = async (onSaved = vi.fn()) => {
    data.updatePlan.mockReset();
    data.updatePlan.mockRejectedValueOnce(new PlanChangedError(now as never)).mockResolvedValue(undefined);
    data.plans = [opened] as never;
    render(<PlanFormScreen editingPlan={opened as never} onBack={noop} onSaved={onSaved} />);
    fireEvent.change(screen.getByLabelText("Nazwa planu"), { target: { value: "Moja nazwa" } });
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    expect(await screen.findByText("Którą wersję zostawić?")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Nowa wersja" }).textContent).toContain("Dodane: Wyciskanie hantli");
    expect(screen.getByRole("region", { name: "Twoja wersja" }).textContent).toContain("Nazwa: Moja nazwa");
    expect(onSaved).not.toHaveBeenCalled();
    return onSaved;
  };

  it("'Weź nową' shows the plan as it is now and saves nothing", async () => {
    await conflict();
    fireEvent.click(screen.getByText("Weź nową"));
    expect(screen.getByDisplayValue("Plan trenera")).toBeTruthy();
    expect(screen.getByText("Wyciskanie hantli")).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Zapisz zmiany" }).disabled).toBe(true);
    expect(data.updatePlan).toHaveBeenCalledTimes(1);
  });

  it("'Zapisz moją' sends the same edit again, now over the new plan", async () => {
    const onSaved = await conflict();
    fireEvent.click(screen.getByText("Zapisz moją"));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(data.updatePlan.mock.calls[1]).toEqual(["p1", expect.objectContaining({ name: "Moja nazwa", exerciseIds: ["bench"] }), now]);
  });
});
