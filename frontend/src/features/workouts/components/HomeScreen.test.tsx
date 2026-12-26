// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { saveProgressionSettings, saveWeightTracking } from "@/utils/progressionStore";
import { DEFAULT_PROGRESSION } from "@/utils/progression";
import fixture from "../../../../../shared/parity/homeHints.json";
import { HomeScreen } from "./HomeScreen";

const auth = vi.hoisted(() => ({ bodyWeights: null as Array<{ date: string; kg: number }> | null, save: vi.fn(), activePlanKey: null as string | null }));
const data = vi.hoisted(() => ({ workouts: [] as unknown[], plans: [] as unknown[] }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: "u1", weeklyGoals: null, bodyWeights: auth.bodyWeights, activePlanKey: auth.activePlanKey }, saveBodyWeight: auth.save }),
}));
vi.mock("@/contexts/data", () => ({ useData: () => ({ workouts: data.workouts, plans: data.plans, isLoading: false }) }));

const props = () => ({ onSelectWorkout: vi.fn(), onNewWorkout: vi.fn(), onStartPlan: vi.fn(), onChoosePlan: vi.fn(), onOpenPlans: vi.fn() });
const renderHome = (p = props()) => {
  render(<HomeScreen {...p} />);
  return p;
};

const tile = () => screen.getByTestId("summary-stat-bodyWeight");

describe("HomeScreen: Waga tile (ADR 038, 053)", () => {
  beforeEach(() => {
    saveWeightTracking(true);
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    vi.setSystemTime(new Date(2026, 11, 18, 10));
    auth.save.mockReset().mockResolvedValue(undefined);
    auth.bodyWeights = null;
    data.workouts = [];
    data.plans = [];
  });
  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.useRealTimers();
  });

  it("is the third tile; the separate button and the yearly tile are gone", () => {
    renderHome();
    expect(screen.getAllByTestId(/^summary-stat-/).map((el) => el.dataset.testid)).toEqual([
      "summary-stat-weekThisGoal",
      "summary-stat-weekStreak",
      "summary-stat-bodyWeight",
    ]);
    expect(screen.queryByTestId("body-weight-card")).toBeNull();
    expect(screen.queryByText("Ten rok")).toBeNull();
    expect(screen.queryByText("Historia")).toBeNull();
  });

  it("no weight yet: Dodaj / dzisiejszą wagę", () => {
    renderHome();
    expect(tile().textContent).toBe("+WagaDodajdzisiejszą wagę");
  });

  it("weight logged today: the kg and dziś", () => {
    auth.bodyWeights = [{ date: "2026-12-18", kg: 82.4 }];
    renderHome();
    expect(tile().textContent).toBe("+Waga82,4 kgdziś");
  });

  it("older weight: the last kg and its day", () => {
    auth.bodyWeights = [{ date: "2026-12-01", kg: 83 }, { date: "2026-12-17", kg: 82.4 }];
    renderHome();
    expect(tile().textContent).toBe("+Waga82,4 kgostatnio 17 gru");
  });

  it("tapping the tile opens the entry prefilled with the last weight and saves today's kg", () => {
    auth.bodyWeights = [{ date: "2026-12-17", kg: 82.4 }];
    renderHome();
    fireEvent.click(tile());
    const dialog = within(screen.getByRole("dialog"));
    expect((dialog.getByLabelText("Waga w kg") as HTMLInputElement).value).toBe("82,4");
    fireEvent.change(dialog.getByLabelText("Waga w kg"), { target: { value: "82,1" } });
    fireEvent.click(dialog.getByText("Zapisz"));
    expect(auth.save).toHaveBeenCalledWith({ date: "2026-12-18", kg: 82.1 });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("the same weight as last time can be saved for today (the weight holds)", () => {
    auth.bodyWeights = [{ date: "2026-12-17", kg: 82.4 }];
    renderHome();
    fireEvent.click(tile());
    fireEvent.click(within(screen.getByRole("dialog")).getByText("Zapisz"));
    expect(auth.save).toHaveBeenCalledWith({ date: "2026-12-18", kg: 82.4 });
  });

  it("tracking off: no Waga tile by default, three picked stats, Waga is an optional pick (ADR 061)", () => {
    saveWeightTracking(false);
    auth.bodyWeights = [{ date: "2026-12-17", kg: 82.4 }];
    renderHome();
    expect(screen.queryByTestId("summary-stat-bodyWeight")).toBeNull();
    expect(screen.getAllByTestId(/^summary-stat-/)).toHaveLength(3);
    fireEvent.click(screen.getByTestId("summary-stat-weekThisGoal"));
    expect(screen.getByText("Zaznacz 3, w kolejności na karcie")).toBeTruthy();
    expect(screen.getByText("Waga ciała")).toBeTruthy();
  });

  it("tracking on: Waga stays third, the picker picks the other two", () => {
    renderHome();
    fireEvent.click(screen.getByTestId("summary-stat-weekThisGoal"));
    expect(screen.getByText("Zaznacz 2, w kolejności na karcie. Trzecia jest zawsze waga.")).toBeTruthy();
    expect(screen.queryByText("Waga ciała")).toBeNull();
  });

  it("no entry today: no extra button, the Waga tile is highlighted and opens the entry; not once logged (ADR 061)", () => {
    auth.bodyWeights = [{ date: "2026-12-17", kg: 82.4 }];
    renderHome();
    expect(screen.getAllByRole("button", { name: /Waga/ })).toEqual([tile()]);
    expect(tile().dataset.due).toBe("true");
    fireEvent.click(tile());
    expect(screen.getByRole("dialog")).toBeTruthy();
    cleanup();
    auth.bodyWeights = [{ date: "2026-12-18", kg: 82.4 }];
    renderHome();
    expect(tile().dataset.due).toBeUndefined();
  });
});

const plan = (id: string, name: string, isFavorite: boolean) => ({ id, name, creatorUserId: "u1", isFavorite, items: [{ id: "i", exerciseId: "bench", orderInPlan: 1, exercise: { name: "Wyciskanie leżąc", muscleGroups: [] } }] });
/** The same plan with a squat too, the exercise with the best recent progress in the fixture. */
const withSquat = <P extends { items: unknown[] }>(p: P): P => ({ ...p, items: [...p.items, { id: "i2", exerciseId: "squat", orderInPlan: 2, exercise: { name: "Przysiad", muscleGroups: [] } }] });

describe("HomeScreen: quick start and hints (#404)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-20T12:00:00.000Z"));
    data.workouts = fixture.hints.workouts;
    data.plans = [plan("a", "Plan A", true), plan("b", "Plan B", false), plan("c", "Plan C", true)];
  });
  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.useRealTimers();
  });

  it("favourite plans start with one tap; no empty workout or all-plans buttons there", () => {
    data.workouts = fixture.hints.workouts.filter((w) => w.status !== "DRAFT");
    const p = renderHome();
    const quick = within(screen.getByTestId("quick-start"));
    expect(quick.queryByText("Plan B")).toBeNull();
    fireEvent.click(quick.getByText("Plan C"));
    expect(p.onStartPlan).toHaveBeenCalledWith(expect.objectContaining({ id: "c" }));
    expect(quick.queryByText("Pusty trening")).toBeNull();
    expect(quick.queryByText("Wszystkie plany")).toBeNull();
  });

  it("no favourite plans: no quick start section", () => {
    data.workouts = fixture.hints.workouts.filter((w) => w.status !== "DRAFT");
    data.plans = (data.plans as Array<Record<string, unknown>>).map((pl) => ({ ...pl, isFavorite: false }));
    renderHome();
    expect(screen.queryByTestId("quick-start")).toBeNull();
  });

  it("a workout in progress replaces the quick start", () => {
    data.workouts = [...fixture.hints.workouts.filter((w) => w.status !== "DRAFT"), { ...fixture.hints.workouts[3], workoutName: "Nogi" }];
    const p = renderHome();
    expect(screen.queryByTestId("quick-start")).toBeNull();
    fireEvent.click(screen.getByText("Nogi"));
    expect(p.onSelectWorkout).toHaveBeenCalledWith("draft");
  });

  it("hints: progress only with suggestions off, the plan target first with them on", () => {
    data.plans = (data.plans as ReturnType<typeof plan>[]).map(withSquat);
    renderHome();
    expect(within(screen.getByTestId("home-hints")).getAllByText(/./).map((el) => el.textContent)).toEqual([
      "Podpowiedzi",
      "Ostatnio dobrze Ci idzie: Przysiad",
      "Rekord w ostatnim treningu, +12,5% siły w 4 tygodnie",
    ]);
    cleanup();
    saveProgressionSettings({ ...DEFAULT_PROGRESSION, enabled: true });
    renderHome();
    expect(screen.getByTestId("home-hints").textContent).toContain("Dziś spróbuj 65 kgWyciskanie leżąc · 3 × 6 powt.");
  });

  it("no data: no hints", () => {
    data.workouts = [];
    renderHome();
    expect(screen.queryByTestId("home-hints")).toBeNull();
  });

  it("Twoje osiągnięcia: a drop in the last workout shows a gentle note; none without a drop (ADR 062)", () => {
    data.workouts = fixture.dip[0].workouts as never;
    renderHome();
    expect(within(screen.getByTestId("achievements")).getByText("Twoje osiągnięcia")).toBeTruthy();
    expect(screen.getByTestId("dip-note").textContent).toContain("Ostatnio słabiej: Wyciskanie leżąc75 kg, wcześniej 80 kg.");
    expect(screen.getByTestId("dip-note").outerHTML).not.toContain("--gg-error"); // not an error of the app (ADR 088)
    expect(screen.getByTestId("dip-note").getAttribute("style")).toContain("var(--gg-surface2)"); // stands out from the cards (#511, ADR 096)
    cleanup();
    data.workouts = fixture.dip[2].workouts as never;
    renderHome();
    expect(screen.queryByTestId("dip-note")).toBeNull();
  });
});

describe("HomeScreen: a new user (ADR 100)", () => {
  const builtIn = { ...plan("b1", "FBW Mężczyzna - Trening A", false), creatorUserId: null, programId: "fbw", programName: "FBW Mężczyzna", dayName: "Trening A", dayOrder: 0 };
  const own = { ...builtIn, id: "o1", creatorUserId: "u1", programId: "own" };
  const steps = () => screen.queryAllByRole("listitem").filter((li) => li.dataset.state).map((li) => li.dataset.state);
  const chooseFbw = () => ["Dobierz plan", "Męski", "Dopiero zaczynam", "Wybieram ten plan"].forEach((name) => fireEvent.click(screen.getByRole("button", { name })));
  beforeEach(() => {
    localStorage.clear();
    data.workouts = [];
    data.plans = [builtIn];
    auth.activePlanKey = null;
  });
  afterEach(() => {
    cleanup();
    localStorage.clear();
    auth.activePlanKey = null;
  });

  it("the survey stays until the whole plan is saved, then the first day and the next step show", async () => {
    let saved!: (ok: boolean) => void;
    const p = { ...props(), onChoosePlan: vi.fn(() => new Promise<boolean>((r) => (saved = r))) };
    const view = render(<HomeScreen {...p} />);
    chooseFbw();
    expect(p.onChoosePlan).toHaveBeenCalledWith(builtIn);
    data.plans = [builtIn, own]; // the first day is there, the rest is still being saved
    auth.activePlanKey = "own";
    view.rerender(<HomeScreen {...p} coachNews={null} />);
    expect(screen.getByTestId("plan-match")).toBeTruthy();
    await act(async () => saved(true));
    expect(screen.queryByTestId("plan-match")).toBeNull();
    expect(screen.getByTestId("today-plan")).toBeTruthy();
    expect(steps()).toEqual(["done", "current", "todo", "todo"]);
  });

  it("a failed save keeps the proposal, so it can be tried again", async () => {
    const p = { ...props(), onChoosePlan: vi.fn(async () => false) };
    render(<HomeScreen {...p} />);
    chooseFbw();
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: "Wybieram ten plan" }));
    expect(p.onChoosePlan).toHaveBeenCalledTimes(2);
    await act(async () => {});
  });

  it("one step or the whole tutorial can be skipped, and stays skipped", () => {
    renderHome();
    expect(steps()).toEqual(["current", "todo", "todo", "todo"]);
    fireEvent.click(screen.getByRole("button", { name: "Pomiń krok: Wybierz plan" }));
    expect(steps()).toEqual(["skipped", "current", "todo", "todo"]);
    fireEvent.click(screen.getByRole("button", { name: "Pomiń samouczek" }));
    expect(screen.queryByTestId("first-steps")).toBeNull();
    cleanup();
    renderHome();
    expect(screen.queryByTestId("first-steps")).toBeNull();
  });

  it("someone with a finished workout and no own plan gets the survey, not the tutorial", () => {
    data.workouts = [{ ...fixture.hints.workouts.find((w) => w.status === "COMPLETED")!, workoutDate: "2020-01-01T10:00:00.000Z" }];
    renderHome();
    expect(screen.getByTestId("plan-match")).toBeTruthy();
    expect(screen.queryByTestId("first-steps")).toBeNull();
  });
});

describe("HomeScreen: active plan (ADR 067)", () => {
  it("the hints are about the recommended day only, named in the heading (ADR 071)", () => {
    auth.activePlanKey = "g";
    data.plans = [day("a", "Push", 0), withSquat(day("b", "Nogi", 1)), withSquat(plan("fav", "Ulubiony", true))];
    data.workouts = fixture.hints.workouts.filter((w) => w.status !== "DRAFT");
    renderHome();
    expect(screen.queryByTestId("home-hints")).toBeNull(); // the progress is on a squat, not in Push
    cleanup();
    data.workouts = [...data.workouts, done("a", "2026-12-18T10:00:00.000Z")];
    renderHome();
    expect(screen.getByTestId("home-hints").textContent).toMatch(/^Podpowiedzi · NogiOstatnio dobrze Ci idzie: Przysiad/);
  });

  const day = (id: string, dayName: string, dayOrder: number, over: Record<string, unknown> = {}) => ({ ...plan(id, `Split - ${dayName}`, false), programId: "g", programName: "Split", dayName, dayOrder, ...over });
  const done = (planId: string, date: string) => ({ id: `w-${planId}-${date}`, status: "COMPLETED", workoutPlanId: planId, workoutDate: date, createdAt: date, items: [] });
  beforeEach(() => {
    data.plans = [day("c", "Nogi", 2), day("a", "Push", 0), day("b", "Pull", 1), plan("fav", "Ulubiony", true)];
    data.workouts = [done("a", "2026-12-10T10:00:00.000Z"), done("b", "2026-12-12T10:00:00.000Z"), done("a", "2026-12-08T10:00:00.000Z")];
  });
  afterEach(() => {
    cleanup();
    auth.activePlanKey = null;
  });

  it("the day after the last done has the one big button above the achievements, the plan's other days follow; each starts its day (ADR 076)", () => {
    auth.activePlanKey = "g";
    const p = renderHome();
    const section = within(screen.getByTestId("active-plan"));
    expect(screen.getByTestId("today-plan").textContent).toMatch(/^DziśNogiSplit · 1 ćwiczenie/);
    expect(section.getAllByRole("button").map((b) => b.textContent?.split("1 ")[0])).toEqual(["Rozpocznij trening", "Push", "Pull"]);
    expect(screen.getByTestId("active-plan").compareDocumentPosition(screen.getByTestId("achievements"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.queryByTestId("quick-start")).toBeNull();
    expect(screen.queryByTestId("active-plan-hint")).toBeNull();
    fireEvent.click(section.getByText("Pull"));
    expect(p.onStartPlan).toHaveBeenCalledWith(expect.objectContaining({ id: "b" }));
    fireEvent.click(section.getByText("Rozpocznij trening"));
    expect(p.onStartPlan).toHaveBeenLastCalledWith(expect.objectContaining({ id: "c" }));
  });

  it("after a finished workout today, also one without a plan, nothing is offered: only what comes next (#526, ADR 098)", () => {
    const now = new Date().toISOString();
    data.workouts = [{ ...done("x", now), workoutPlanId: null }, ...data.workouts];
    auth.activePlanKey = "g";
    renderHome();
    expect(screen.getByTestId("done-today").textContent).toBe("DziśTrening zrobionyNastępnym razem: Nogi");
    expect(screen.queryByTestId("active-plan")).toBeNull();
    expect(screen.queryByText("Rozpocznij trening")).toBeNull();
    cleanup();
    auth.activePlanKey = null;
    renderHome();
    expect(screen.getByTestId("done-today").textContent).toBe("DziśTrening zrobiony");
    expect(screen.queryByTestId("quick-start")).toBeNull();
    cleanup();
    data.workouts = [{ ...done("a", now), id: "draft", status: "DRAFT" }, ...data.workouts];
    renderHome();
    expect(screen.queryByTestId("done-today")).toBeNull();
    expect(screen.getByText("Trening w toku")).toBeTruthy();
  });

  it("an extra day (ADR 070) comes last, marked 'Dodatkowy', and is never today's day", () => {
    auth.activePlanKey = "g";
    data.plans = [day("x", "Ekstra", 0, { dayOptional: true }), day("a", "Push", 1), day("b", "Pull", 2)];
    // The extra day was done last: the rotation goes on from Pull to Push.
    data.workouts = [done("b", "2026-12-10T10:00:00.000Z"), done("x", "2026-12-12T10:00:00.000Z")];
    renderHome();
    const section = within(screen.getByTestId("active-plan"));
    expect(section.getAllByRole("button").map((b) => b.textContent?.split("1 ")[0])).toEqual(["Rozpocznij trening", "Pull", "EkstraDodatkowy"]);
    expect(screen.getByTestId("home-extra-x").textContent).toBe("Dodatkowy");
    expect(within(screen.getByTestId("today-plan")).getByText("Push")).toBeTruthy();
    expect(screen.queryByTestId("home-extra-a")).toBeNull();
  });

  it("no active plan, or it was deleted: the hint above the favourites' quick start", () => {
    for (const key of [null, "gone"]) {
      auth.activePlanKey = key;
      const p = renderHome();
      expect(screen.queryByTestId("active-plan")).toBeNull();
      expect(screen.getByTestId("active-plan-hint").textContent).toBe("Ustaw plan jako aktywny, a tu zobaczysz jego dni.Wybierz plan");
      fireEvent.click(screen.getByRole("button", { name: "Wybierz plan" }));
      expect(p.onOpenPlans).toHaveBeenCalledOnce();
      expect(within(screen.getByTestId("quick-start")).getByText("Ulubiony")).toBeTruthy();
      cleanup();
    }
  });
});
