// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ARTICLES, articleReadKey } from "@/utils/articles";
import { saveDeviceFlag, saveProgressionSettings, saveWeightTracking } from "@/utils/progressionStore";
import { DEFAULT_PROGRESSION } from "@/utils/progression";
import fixture from "../../../../../shared/parity/homeHints.json";
import { HomeScreen } from "./HomeScreen";

const auth = vi.hoisted(() => ({ bodyWeights: null as Array<{ date: string; kg: number }> | null, save: vi.fn(), activePlanKey: null as string | null }));
const data = vi.hoisted(() => ({ workouts: [] as unknown[], plans: [] as unknown[] }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: "u1", weeklyGoals: null, bodyWeights: auth.bodyWeights, activePlanKey: auth.activePlanKey }, saveBodyWeight: auth.save }),
}));
vi.mock("@/contexts/data", () => ({ useData: () => ({ workouts: data.workouts, plans: data.plans, isLoading: false }) }));

const props = () => ({ onSelectWorkout: vi.fn(), onNewWorkout: vi.fn(), onStartPlan: vi.fn(), onChoosePlan: vi.fn(), onOpenPlans: vi.fn(), onOpenArticle: vi.fn(), onOpenKnowledge: vi.fn(), onOpenExercises: vi.fn() });
const renderHome = (p = props()) => {
  render(<HomeScreen {...p} />);
  return p;
};

const trained = (workoutDate: string) => ({ id: `t-${workoutDate}`, status: "COMPLETED", workoutPlanId: null, workoutDate, createdAt: workoutDate, items: [] });

describe("HomeScreen: today's weight and an article (ADR 112)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 18, 10));
    auth.save.mockReset().mockResolvedValue(undefined);
    auth.bodyWeights = [{ date: "2026-12-17", kg: 82.4 }];
    data.workouts = [];
    data.plans = [];
  });
  afterEach(() => {
    cleanup();
    localStorage.clear();
    auth.bodyWeights = null;
    vi.useRealTimers();
  });

  it("no weight today: one tile opens the entry; the achievements are in Statystyki", () => {
    renderHome();
    expect(screen.queryByText("Twoje osiągnięcia")).toBeNull();
    expect(screen.getByTestId("weight-due").textContent).toBe("Ostatnio 82,4 kgDodaj dzisiejszą wagę");
    fireEvent.click(screen.getByTestId("weight-due"));
    fireEvent.click(within(screen.getByRole("dialog")).getByText("Zapisz"));
    expect(auth.save).toHaveBeenCalledWith({ date: "2026-12-18", kg: 82.4 });
  });

  it("weight logged today, or tracking off: no tile", () => {
    auth.bodyWeights = [{ date: "2026-12-18", kg: 82.4 }];
    renderHome();
    expect(screen.queryByTestId("weight-due")).toBeNull();
    cleanup();
    auth.bodyWeights = [{ date: "2026-12-17", kg: 82.4 }];
    saveWeightTracking(false);
    renderHome();
    expect(screen.queryByTestId("weight-due")).toBeNull();
  });

  it("proposes the first article not read yet, and none once all are read", () => {
    data.workouts = [trained("2026-12-17T16:00:00.000Z")];
    saveDeviceFlag(articleReadKey(ARTICLES[0].id));
    const p = renderHome();
    fireEvent.click(within(screen.getByTestId("article-card")).getByText(ARTICLES[1].title));
    expect(p.onOpenArticle).toHaveBeenCalledWith(ARTICLES[1].id);
    cleanup();
    for (const a of ARTICLES) saveDeviceFlag(articleReadKey(a.id));
    renderHome();
    expect(screen.queryByTestId("article-card")).toBeNull();
  });

  it("after a read article the next one waits a week (ADR 152)", () => {
    data.workouts = [trained("2026-12-17T16:00:00.000Z")];
    renderHome();
    saveDeviceFlag(articleReadKey(ARTICLES[0].id));
    cleanup();
    renderHome();
    expect(screen.queryByTestId("article-card")).toBeNull();
    cleanup();
    vi.setSystemTime(new Date(2026, 11, 25, 10));
    data.workouts = [trained("2026-12-24T16:00:00.000Z")];
    renderHome();
    expect(screen.getByTestId("article-card").textContent).toContain(ARTICLES[1].title);
  });

  it("no article before today's workout or during one; the list of all is always there (ADR 152)", () => {
    data.workouts = [trained("2026-12-15T16:00:00.000Z")];
    const p = renderHome();
    expect(screen.queryByTestId("article-card")).toBeNull();
    fireEvent.click(screen.getByTestId("tile-knowledge"));
    expect(p.onOpenKnowledge).toHaveBeenCalled();
    cleanup();
    data.workouts = [trained("2026-12-17T16:00:00.000Z"), { ...trained("2026-12-18T08:00:00.000Z"), status: "DRAFT" }];
    renderHome();
    expect(screen.queryByTestId("article-card")).toBeNull();
    expect(screen.getByTestId("tile-knowledge")).toBeTruthy();
  });

  it("after today's workout a tile opens it; someone new gets the exercises (ADR 152)", () => {
    data.workouts = [trained("2026-12-18T07:00:00.000Z")];
    const p = renderHome();
    expect(screen.queryByTestId("tile-exercises")).toBeNull();
    fireEvent.click(screen.getByTestId("tile-done"));
    expect(p.onSelectWorkout).toHaveBeenCalledWith("t-2026-12-18T07:00:00.000Z");
    cleanup();
    data.workouts = [];
    const fresh = renderHome();
    fireEvent.click(screen.getByTestId("tile-exercises"));
    expect(fresh.onOpenExercises).toHaveBeenCalled();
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
    expect(quick.queryByText("Trenuj bez planu")).toBeNull();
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
    data.workouts = fixture.hints.workouts.filter((w) => w.status !== "DRAFT");
    data.plans = (data.plans as ReturnType<typeof plan>[]).map(withSquat);
    renderHome();
    expect(screen.getByTestId("tile-hints").textContent).toBe("PodpowiedźOstatnio dobrze Ci idzie: Przysiad");
    fireEvent.click(screen.getByTestId("tile-hints"));
    expect(within(screen.getByTestId("home-hints")).getAllByText(/./).map((el) => el.textContent)).toEqual([
      "Ostatnio dobrze Ci idzie: Przysiad",
      "Rekord w ostatnim treningu, +12,5% siły w 4 tygodnie",
    ]);
    cleanup();
    saveProgressionSettings({ ...DEFAULT_PROGRESSION, enabled: true });
    renderHome();
    fireEvent.click(screen.getByTestId("tile-hints"));
    expect(screen.getByTestId("home-hints").textContent).toContain("Dziś spróbuj 65 kgWyciskanie leżąc · 3 × 6 powt.");
  });

  it("no data: no hints", () => {
    data.workouts = [];
    renderHome();
    expect(screen.queryByTestId("tile-hints")).toBeNull();
  });

  it("two weaker workouts in a row show a gentle note; none without a drop (ADR 062, 143)", () => {
    data.workouts = fixture.dip[0].workouts as never;
    renderHome();
    expect(screen.getByTestId("dip-note").textContent).toContain("Ostatnio słabiej: Wyciskanie leżącDwa ostatnie treningi lżej: 75 kg, wcześniej 80 kg.");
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
  const chooseFbw = () => ["Dobierz plan", "Męski", "Dopiero zaczynam", "Pomiń", "3 dni", "Pomiń", "Pomiń", "Wszystko po równo", "Wybieram ten plan"].forEach((name) => fireEvent.click(screen.getByRole("button", { name })));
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

  it("the survey stays until the whole plan is saved, then the first day shows", async () => {
    let saved!: (ok: boolean) => void;
    const p = { ...props(), onChoosePlan: vi.fn(() => new Promise<boolean>((r) => (saved = r))) };
    const view = render(<HomeScreen {...p} />);
    chooseFbw();
    expect(p.onChoosePlan).toHaveBeenCalledWith(builtIn, null);
    data.plans = [builtIn, own]; // the first day is there, the rest is still being saved
    auth.activePlanKey = "own";
    view.rerender(<HomeScreen {...p} coachNews={null} />);
    expect(screen.getByTestId("plan-match")).toBeTruthy();
    await act(async () => saved(true));
    expect(screen.queryByTestId("plan-match")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Zostaw domyślne" }));
    expect(screen.getByTestId("today-plan")).toBeTruthy();
    expect(document.querySelector('[data-tour="start"]')?.textContent).toBe("Rozpocznij trening");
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

  it("someone with a finished workout and no own plan gets the survey", () => {
    data.workouts = [{ ...fixture.hints.workouts.find((w) => w.status === "COMPLETED")!, workoutDate: "2020-01-01T10:00:00.000Z" }];
    renderHome();
    expect(screen.getByTestId("plan-match")).toBeTruthy();
  });

  it("The X ends the proposals for good: no plan card and no plan to set (#578)", () => {
    renderHome();
    fireEvent.click(screen.getByRole("button", { name: "Nie proponuj planu" }));
    expect(screen.queryByTestId("plan-match")).toBeNull();
    cleanup();
    renderHome();
    for (const id of ["plan-match", "active-plan", "active-plan-hint", "quick-start"]) expect(screen.queryByTestId(id)).toBeNull();
  });
});

describe("HomeScreen: active plan (ADR 067)", () => {
  it("the hints are about the recommended day only, named in the heading (ADR 071)", () => {
    auth.activePlanKey = "g";
    data.plans = [day("a", "Push", 0), withSquat(day("b", "Nogi", 1)), withSquat(plan("fav", "Ulubiony", true))];
    data.workouts = fixture.hints.workouts.filter((w) => w.status !== "DRAFT");
    renderHome();
    expect(screen.queryByTestId("tile-hints")).toBeNull(); // the progress is on a squat, not in Push
    cleanup();
    data.workouts = [...data.workouts, done("a", "2026-12-18T10:00:00.000Z")];
    renderHome();
    fireEvent.click(screen.getByTestId("tile-hints"));
    expect(screen.getByRole("dialog").textContent).toMatch(/^PodpowiedziNogiOstatnio dobrze Ci idzie: Przysiad/);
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

  it("the day after the last done has the one big button above the rest, the plan's other days wait behind a tile; each starts its day (ADR 076, 152)", () => {
    auth.activePlanKey = "g";
    const p = renderHome();
    const section = within(screen.getByTestId("active-plan"));
    expect(screen.getByTestId("today-plan").textContent).toMatch(/^Dzisiejszy treningNogiSplit · 1\sćwiczenie/);
    expect(section.getAllByRole("button").map((b) => b.textContent?.split("1 ")[0])).toEqual(["Rozpocznij trening"]);
    expect(screen.getByTestId("active-plan").compareDocumentPosition(screen.getByTestId("start-tiles"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.queryByTestId("quick-start")).toBeNull();
    expect(screen.queryByTestId("active-plan-hint")).toBeNull();
    expect(screen.getByTestId("tile-days").textContent).toBe("Inny dzień planu2 do wyboru");
    fireEvent.click(screen.getByTestId("tile-days"));
    expect(within(screen.getByTestId("other-days")).getAllByRole("button").map((b) => b.textContent?.split("1 ")[0])).toEqual(["Push", "Pull"]);
    fireEvent.click(screen.getByText("Pull"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(p.onStartPlan).toHaveBeenCalledWith(expect.objectContaining({ id: "b" }));
    fireEvent.click(section.getByText("Rozpocznij trening"));
    expect(p.onStartPlan).toHaveBeenLastCalledWith(expect.objectContaining({ id: "c" }));
  });

  it("'Luźny trening' is a card of its own with the user's other plans, favourites first, never the active one (ADR 130)", () => {
    auth.activePlanKey = "g";
    data.plans = [...data.plans, { ...plan("abs", "Brzuch", false) }];
    const p = renderHome();
    const card = within(screen.getByTestId("extra-workouts"));
    expect(screen.getByTestId("extra-workouts").textContent).toMatch(/^Luźny treningWybierz, na co masz dziś ochotę/);
    expect(card.getAllByRole("button").map((b) => b.textContent)).toEqual(["Ulubiony1 ćw.", "Brzuch1 ćw."]);
    expect(within(screen.getByTestId("active-plan")).queryByText("Brzuch")).toBeNull();
    fireEvent.click(card.getByText("Brzuch"));
    expect(p.onStartPlan).toHaveBeenCalledWith(expect.objectContaining({ id: "abs" }));
    cleanup();
    data.plans = data.plans.filter((x) => (x as { programId?: string | null }).programId === "g");
    renderHome();
    expect(screen.queryByTestId("extra-workouts")).toBeNull();
  });

  it("another plan stays after the main training, does not hide it when done first, and waits during a workout (ADR 130)", () => {
    auth.activePlanKey = "g";
    const now = new Date().toISOString();
    const before = data.workouts;
    data.plans = [...data.plans, { ...plan("abs", "Brzuch", true) }];
    data.workouts = [done("a", now), ...before];
    renderHome();
    expect([!!screen.getByTestId("done-today"), !!screen.getByTestId("extra-workouts")]).toEqual([true, true]);
    cleanup();
    data.workouts = [{ ...done("abs", now) }, ...before];
    renderHome();
    expect(screen.queryByTestId("done-today")).toBeNull();
    expect(screen.getByTestId("today-plan").textContent).toMatch(/^Dzisiejszy trening/);
    cleanup();
    data.workouts = [{ ...done("a", now), id: "draft", status: "DRAFT" }, ...before];
    renderHome();
    expect(screen.queryByTestId("extra-workouts")).toBeNull();
    cleanup();
    // Without an active plan the quick start has the plans, so there is no second list.
    auth.activePlanKey = null;
    data.workouts = before;
    renderHome();
    expect(within(screen.getByTestId("quick-start")).getByText("Brzuch")).toBeTruthy();
    expect(screen.queryByTestId("extra-workouts")).toBeNull();
  });

  it("after a finished workout today, also one without a plan, nothing is offered: only what comes next (#526, ADR 098)", () => {
    const now = new Date().toISOString();
    data.workouts = [{ ...done("x", now), workoutPlanId: null }, ...data.workouts];
    auth.activePlanKey = "g";
    renderHome();
    expect(screen.getByTestId("done-today").textContent).toBe("Dzisiejszy treningZrobionyNastępnym razem: Nogi");
    expect(screen.queryByTestId("active-plan")).toBeNull();
    expect(screen.queryByText("Rozpocznij trening")).toBeNull();
    cleanup();
    auth.activePlanKey = null;
    renderHome();
    expect(screen.getByTestId("done-today").textContent).toBe("Dzisiejszy treningZrobiony");
    expect(screen.queryByTestId("quick-start")).toBeNull();
    cleanup();
    data.workouts = [{ ...done("a", now), id: "draft", status: "DRAFT" }, ...data.workouts];
    renderHome();
    expect(screen.queryByTestId("done-today")).toBeNull();
    expect(screen.getByText("Trening w toku")).toBeTruthy();
  });

  it("says roughly how long today's day takes, nothing for an empty day (#612)", () => {
    auth.activePlanKey = "g";
    data.plans = [withSquat(day("a", "Nogi", 0))];
    renderHome();
    expect(screen.getByTestId("today-plan").textContent).toMatch(/^Dzisiejszy treningNogiSplit · 2\sćwiczenia · ok\.\s10\smin/);
    cleanup();
    data.plans = [day("a", "Nogi", 0, { items: [] })];
    renderHome();
    expect(screen.getByTestId("today-plan").textContent).not.toContain("ok.");
  });

  it("an extra day (ADR 070) comes last, marked 'dodatkowy', and is never today's day", () => {
    auth.activePlanKey = "g";
    data.plans = [day("x", "Ekstra", 0, { dayOptional: true }), day("a", "Push", 1), day("b", "Pull", 2)];
    // The extra day was done last: the rotation goes on from Pull to Push.
    data.workouts = [done("b", "2026-12-10T10:00:00.000Z"), done("x", "2026-12-12T10:00:00.000Z")];
    renderHome();
    fireEvent.click(screen.getByTestId("tile-days"));
    expect(within(screen.getByTestId("other-days")).getAllByRole("button").map((b) => b.textContent)).toEqual([expect.stringMatching(/^Pull\d/), expect.stringMatching(/^Ekstradodatkowy, /)]);
    expect(within(screen.getByTestId("today-plan")).getByText("Push")).toBeTruthy();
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
