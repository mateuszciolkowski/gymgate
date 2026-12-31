// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { WorkoutFormModal } from "./WorkoutFormModal";

const state = vi.hoisted(() => ({ activePlanKey: null as string | null, workouts: [] as unknown[], days: [] as unknown[] }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1", isAdmin: false, defaultGymId: "g1", activePlanKey: state.activePlanKey } }) }));
vi.mock("@/utils/gyms", async (load) => ({
  ...(await load<typeof import("@/utils/gyms")>()),
  useGyms: () => [{ id: "g1", name: "Zdrofit", street: "Długa 3", city: "Gdańsk" }],
}));

const plan = (id: string, name: string, shortName: string, over = {}) => ({ id, name, shortName, creatorUserId: "u1", isFavorite: false, items: [], ...over });
const plans = [plan("built-in", "Full Body", "FBW", { creatorUserId: null }), plan("fav", "Push dzień", "Push", { isFavorite: true }), plan("hidden", "Bez gwiazdki", "X")];
vi.mock("@/contexts/data", () => ({ useData: () => ({ plans: [...plans, ...state.days], workouts: state.workouts }) }));

beforeAll(() => {
  vi.stubEnv("TZ", "Europe/Warsaw");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-07-14T22:30:00Z"));
});
afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

afterEach(cleanup);

const EMPTY = "Trenuj bez planuĆwiczenia dodasz w trakcie";
const WHERE = "Dziś, ZdrofitZmień";

describe("WorkoutFormModal: the active plan (ADR 073)", () => {
  afterEach(() => Object.assign(state, { activePlanKey: null, workouts: [], days: [] }));

  it("today's day comes first with the big button, then the other days, extra ones last; they are not repeated below (ADR 076)", async () => {
    const day = (id: string, dayName: string, dayOrder: number, over = {}) => plan(id, `Split - ${dayName}`, "", { programId: "g", programName: "Split", dayName, dayOrder, ...over });
    Object.assign(state, {
      activePlanKey: "g",
      days: [day("x", "Ręce", 0, { dayOptional: true }), day("a", "Góra", 1, { isFavorite: true }), day("b", "Dół", 2)],
      workouts: [{ status: "COMPLETED", workoutPlanId: "a", workoutDate: "2026-07-12T10:00:00.000Z" }],
    });
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<WorkoutFormModal onClose={vi.fn()} onOpenPlans={vi.fn()} onChoosePlan={vi.fn()} onSubmit={onSubmit} />);
    const rows = screen.getAllByRole("button").map((b) => b.textContent);
    expect(screen.getByTestId("today-plan").textContent).toMatch(/^Dzisiejszy treningDół/);
    expect(rows.slice(-7)).toEqual(["Rozpocznij trening", "Góra0 ćwiczeń, ostatnio 12 lipca", "Ręcedodatkowy, 0 ćwiczeń", "Push dzień0 ćw.", "Bez gwiazdki0 ćw.", EMPTY, WHERE]);
    fireEvent.click(screen.getByText("Rozpocznij trening"));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ workoutPlanId: "b", workoutName: "Split - Dół" });
    cleanup();
    state.workouts = [{ status: "COMPLETED", workoutPlanId: "a", workoutDate: "2026-07-14T22:10:00.000Z" }]; // today in Poland
    render(<WorkoutFormModal onClose={vi.fn()} onOpenPlans={vi.fn()} onChoosePlan={vi.fn()} onSubmit={onSubmit} />);
    expect(screen.getByTestId("today-plan").textContent).toMatch(/^Następny treningDół/); // ADR 098
  });
});

describe("WorkoutFormModal", () => {
  it("00:30 Polish time: today is the default day and is sent with the current local time (issue #189)", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<WorkoutFormModal onClose={vi.fn()} onOpenPlans={vi.fn()} onChoosePlan={vi.fn()} onSubmit={onSubmit} />);
    const options = screen.getByRole("button", { name: /^Dziś, Zdrofit/ });
    expect([options.getAttribute("aria-expanded"), options.textContent]).toEqual(["false", WHERE]);
    fireEvent.click(screen.getByText("Zmień"));
    expect([options.getAttribute("aria-expanded"), options.textContent]).toEqual(["true", "Dziś, ZdrofitZwiń"]);
    const input = document.getElementById("workout-date-input") as HTMLInputElement;
    expect(input.value).toBe("2026-07-15");
    expect(input.max).toBe("2026-07-15");
    expect(screen.getByText("15 lipca 2026")).toBeTruthy();
    fireEvent.click(screen.getByText("Trenuj bez planu"));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].workoutDate).toBe("2026-07-14T22:30:00.000Z");
  });

  it("starts with the default gym, which can be dropped (#249)", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const { unmount } = render(<WorkoutFormModal onClose={vi.fn()} onOpenPlans={vi.fn()} onChoosePlan={vi.fn()} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByText("Trenuj bez planu"));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ gymId: "g1", gymName: "Zdrofit" });
    unmount();

    render(<WorkoutFormModal onClose={vi.fn()} onOpenPlans={vi.fn()} onChoosePlan={vi.fn()} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByText("Zmień"));
    fireEvent.click(screen.getByText("Zdrofit"));
    fireEvent.click(screen.getByText("✕ Bez siłowni"));
    fireEvent.click(screen.getByText("Trenuj bez planu"));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
    expect(onSubmit.mock.calls[1][0]).toMatchObject({ gymId: null, gymName: undefined });
  });

  it("shows favourites, the rest under 'Pozostałe plany', folded back from the top (#287); built-in plans are not offered (#402)", () => {
    render(<WorkoutFormModal onClose={vi.fn()} onOpenPlans={vi.fn()} onChoosePlan={vi.fn()} onSubmit={vi.fn()} />);
    const rows = () => screen.getAllByRole("button").map((b) => b.textContent);
    expect(rows().slice(-4)).toEqual(["★PushPush dzień0 ćw.", "Pozostałe plany (1)", EMPTY, WHERE]);
    fireEvent.click(screen.getByText("Pozostałe plany (1)"));
    expect(rows().slice(-5)).toEqual(["★PushPush dzień0 ćw.", "Zwiń pozostałe plany", "XBez gwiazdki0 ćw.", EMPTY, WHERE]);
    expect(screen.queryByText("Full Body")).toBeNull();
    fireEvent.click(screen.getByText("Zwiń pozostałe plany"));
    expect(rows().slice(-3)).toEqual(["Pozostałe plany (1)", EMPTY, WHERE]);
  });

  it("starts a plan in one tap; a second tap does nothing (#166)", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<WorkoutFormModal onClose={vi.fn()} onOpenPlans={vi.fn()} onChoosePlan={vi.fn()} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByText("Pozostałe plany (1)"));
    expect(screen.queryByPlaceholderText("np. Klatka + Triceps")).toBeNull();
    fireEvent.click(screen.getByText("Push dzień"));
    fireEvent.click(screen.getByText("Bez gwiazdki"));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ workoutPlanId: "fav", workoutName: "Push", gymId: "g1" });
  });

  it("keeps a name typed under 'Zmień' when a plan starts", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<WorkoutFormModal onClose={vi.fn()} onOpenPlans={vi.fn()} onChoosePlan={vi.fn()} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByText("Zmień"));
    fireEvent.change(screen.getByPlaceholderText("np. Klatka + Triceps"), { target: { value: "Moja nazwa" } });
    fireEvent.click(screen.getByText("Push dzień"));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ workoutPlanId: "fav", workoutName: "Moja nazwa" });
  });

  it("without an own plan it offers the survey, the ready plans and a workout without one (ADR 141)", async () => {
    const own = plans.splice(0);
    const day = plan("fbw", "FBW Kobieta - Trening A", "", { creatorUserId: null, programId: "f", programName: "FBW Kobieta", dayName: "Trening A", dayOrder: 0 });
    state.days = [day];
    const onOpenPlans = vi.fn();
    const onChoosePlan = vi.fn().mockResolvedValue(true);
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<WorkoutFormModal onClose={vi.fn()} onOpenPlans={onOpenPlans} onChoosePlan={onChoosePlan} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByText("Wybierz gotowy plan"));
    expect(onOpenPlans).toHaveBeenCalledOnce();
    // The survey runs in the same window and comes back to it with the plan saved.
    fireEvent.click(screen.getByRole("button", { name: "Dobierz plan" }));
    for (const name of ["Damski", "Dopiero zaczynam", "Siła", "3 dni", "Około godziny", "Sztangi i hantle też", "Wszystko po równo", "Wybieram ten plan"]) fireEvent.click(screen.getByRole("button", { name }));
    await waitFor(() => expect(screen.getByText("Nowy trening")).toBeTruthy());
    expect(onChoosePlan).toHaveBeenCalledWith(expect.objectContaining({ id: "fbw" }), null);
    fireEvent.click(screen.getByText("Trenuj bez planu"));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0].workoutPlanId).toBeUndefined();
    cleanup();
    state.days = [];
    // Ready plans not on the device yet: no survey to offer.
    render(<WorkoutFormModal onClose={vi.fn()} onOpenPlans={vi.fn()} onChoosePlan={vi.fn()} onSubmit={vi.fn()} />);
    expect(screen.queryByText("Dobierz plan")).toBeNull();
    expect(screen.getByText("Trenuj bez planu")).toBeTruthy();
    plans.push(...own);
  });
});
