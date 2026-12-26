// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AdminPanel } from "./AdminPanel";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/utils/account", async (load) => ({ ...(await load<typeof import("@/utils/account")>()), apiRequest: api }));
vi.mock("@/utils/toast", () => ({ showToast: vi.fn(), showRetryToast: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "boss", isAdmin: true } }) }));
const data = vi.hoisted(() => ({ exercises: [] as unknown[], plans: [] as unknown[], isLoading: false, isOnline: true }));
vi.mock("@/contexts/data", () => ({ useData: () => data }));

const anna = { userId: "a", firstName: "Anna", lastName: "Kowalska", email: "anna@example.com", isAdmin: false, lastWorkoutAt: "2026-12-20T10:00:00.000Z", workoutCount: 3, activePlanName: "FBW" };
const exercise = { id: "s", name: "Przysiad", muscleGroups: ["LEGS"], muscles: [], creator: null, creatorUserId: null };
const plan = { id: "p", name: "FBW", programId: null, creatorUserId: "a", updatedAt: "2026-12-20T10:00:00.000Z", currentVersion: 1, items: [{ id: "i", exerciseId: "s", orderInPlan: 0, exercise, alternativeExerciseIds: [] }] };
const workout = { id: "w", workoutName: "Trening A", workoutDate: "2026-12-20T10:00:00.000Z", status: "COMPLETED", items: [{ id: "wi", exercise, sets: [{ id: "x", weight: 60, repetitions: 8 }] }] };

const solo = { ...plan, id: "solo", name: "Solo" };
const ready = { ...plan, id: "r", name: "Góra dół", creatorUserId: null, audience: "FEMALE" };

let people: () => Promise<unknown>;
const calls = () => api.mock.calls.map(([url]) => String(url).split("/api/admin")[1]);

beforeEach(() => {
  api.mockReset();
  localStorage.clear();
  data.exercises = [exercise];
  data.plans = [ready];
  people = async () => ({ users: [anna], more: false });
  api.mockImplementation(async (url: string) => {
    if (url.includes("/users?")) return people();
    if (url.endsWith("/users/a")) return { user: anna, plans: [plan, solo], activePlanKey: "p", exercises: [], changedByClient: {}, workouts: [workout] };
    if (url.endsWith("/publish")) return { planKey: "p", version: null, noticeId: "n" };
    if (url.includes("/users/a/")) return null;
    return { entries: [{ id: "l", action: "PLAN_DELETED", planName: "FBW", createdAt: "2026-12-20T10:00:00.000Z", adminName: "Mateusz C", subjectName: null }] };
  });
});
afterEach(cleanup);

const openAnna = async () => {
  render(<AdminPanel requestLeave={(go) => go()} onBack={vi.fn()} />);
  fireEvent.click(await screen.findByText("Anna Kowalska"));
  await screen.findByRole("heading", { name: "FBW" });
};
const card = (name: string) => within(screen.getByRole("heading", { name }).closest("[data-plan]") as HTMLElement);
const sent = () => api.mock.calls.filter(([, method]) => method !== "GET").map(([url, method, body]) => [method, String(url).split("/api/admin")[1], body]);

it("finds a person and shows plans and workouts; looking changes nothing", async () => {
  await openAnna();
  expect(screen.getByText("anna@example.com")).toBeTruthy();
  expect(card("FBW").getByText("Aktywny")).toBeTruthy();
  expect(card("FBW").getByText("Przysiad")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Zakończ współpracę" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Postępy" }));
  expect(await screen.findByText("Trening A")).toBeTruthy();
  expect(sent()).toEqual([]);
});

it("changes a person's plan through the admin's address, with words that fit an admin (ADR 108)", async () => {
  await openAnna();
  fireEvent.click(card("FBW").getByRole("button", { name: "Edytuj plan" }));
  fireEvent.change(await screen.findByLabelText("Nazwa planu"), { target: { value: "FBW Ania" } });
  expect(Object.keys(localStorage)).toEqual(["gymgate_coach_draft:admin-boss:a:p"]);
  fireEvent.click(screen.getByRole("button", { name: /^Wyślij tej osobie/ }));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByText("Tak zobaczy to ta osoba")).toBeTruthy();
  fireEvent.click(dialog.getByRole("button", { name: "Wyślij" }));
  await screen.findByRole("heading", { name: "Solo" });
  expect(sent()).toEqual([["POST", "/users/a/plans/publish", expect.objectContaining({ planKey: "p", name: "FBW Ania", base: [{ id: "p", updatedAt: plan.updatedAt }] })]]);
  expect(localStorage).toHaveLength(0);
});

it("gives a ready plan, sets another one active and deletes after a question", async () => {
  await openAnna();
  fireEvent.click(card("Solo").getByRole("button", { name: "Ustaw jako aktywny" }));
  await waitFor(() => expect(sent()).toEqual([["POST", "/users/a/active-plan", { planKey: "solo" }]]));
  fireEvent.click(card("Solo").getByRole("button", { name: "Więcej" }));
  fireEvent.click(screen.getByRole("button", { name: "Usuń plan" }));
  expect(sent()).toHaveLength(1);
  fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Usuń plan" }));
  await waitFor(() => expect(sent()[1]).toEqual(["DELETE", "/users/a/plans/solo", undefined]));
  fireEvent.click(screen.getByRole("button", { name: "Użyj gotowego planu" }));
  fireEvent.click(screen.getByRole("button", { name: "Góra dół" }));
  expect((await screen.findByLabelText("Nazwa planu") as HTMLInputElement).value).toBe("Góra dół");
});

it("searches after typing and says when nobody matches", async () => {
  render(<AdminPanel requestLeave={(go) => go()} onBack={vi.fn()} />);
  await screen.findByText("Anna Kowalska");
  people = async () => ({ users: [], more: false });
  fireEvent.change(screen.getByLabelText("Imię, nazwisko lub e-mail"), { target: { value: "zen & x" } });
  expect(await screen.findByText("Nie ma takiej osoby")).toBeTruthy();
  expect(calls()).toContain("/users?q=zen%20%26%20x");
});

it("an error can be tried again", async () => {
  people = async () => { throw new Error("Brak internetu"); };
  render(<AdminPanel requestLeave={(go) => go()} onBack={vi.fn()} />);
  expect(await screen.findByText("Brak internetu")).toBeTruthy();
  people = async () => ({ users: [anna], more: true });
  fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
  expect(await screen.findByText(/To nie wszyscy/)).toBeTruthy();
});

it("the log names a deleted account", async () => {
  render(<AdminPanel requestLeave={(go) => go()} onBack={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Dziennik" }));
  await waitFor(() => expect(screen.getByText("Usunięty plan: FBW")).toBeTruthy());
  await waitFor(() => expect(screen.getByText("Usunięte konto")).toBeTruthy());
});
