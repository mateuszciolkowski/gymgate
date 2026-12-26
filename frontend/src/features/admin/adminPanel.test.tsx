// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AdminPanel } from "./AdminPanel";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/utils/account", async (load) => ({ ...(await load<typeof import("@/utils/account")>()), apiRequest: api }));

const anna = { userId: "a", firstName: "Anna", lastName: "Kowalska", email: "anna@example.com", isAdmin: false, lastWorkoutAt: "2026-12-20T10:00:00.000Z", workoutCount: 3, activePlanName: "FBW" };
const exercise = { id: "s", name: "Przysiad", muscleGroups: ["LEGS"], muscles: [], creator: null };
const plan = { id: "p", name: "FBW", programId: null, creatorUserId: "a", items: [{ id: "i", exerciseId: "s", orderInPlan: 0, exercise, alternativeExerciseIds: [] }] };
const workout = { id: "w", workoutName: "Trening A", workoutDate: "2026-12-20T10:00:00.000Z", status: "COMPLETED", items: [{ id: "wi", exercise, sets: [{ id: "x", weight: 60, repetitions: 8 }] }] };

let people: () => Promise<unknown>;
const calls = () => api.mock.calls.map(([url]) => String(url).split("/api/admin")[1]);

beforeEach(() => {
  api.mockReset();
  people = async () => ({ users: [anna], more: false });
  api.mockImplementation(async (url: string) => {
    if (url.includes("/users?")) return people();
    if (url.endsWith("/users/a")) return { user: anna, plans: [plan], activePlanKey: "p", workouts: [workout] };
    return { entries: [{ id: "l", action: "OPENED", createdAt: "2026-12-20T10:00:00.000Z", adminName: "Mateusz C", subjectName: null }] };
  });
});
afterEach(cleanup);

it("finds a person and shows plans and workouts, asking the server once per opened person", async () => {
  render(<AdminPanel onBack={vi.fn()} />);
  fireEvent.click(await screen.findByText("Anna Kowalska"));
  expect(await screen.findByText("FBW")).toBeTruthy();
  expect(screen.getByText("Przysiad")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Postępy" }));
  expect(await screen.findByText("Trening A")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Plany" }));
  expect(calls().filter((c) => c === "/users/a")).toHaveLength(1);
  expect(api.mock.calls.every(([, method]) => method === "GET")).toBe(true);
});

it("searches after typing and says when nobody matches", async () => {
  render(<AdminPanel onBack={vi.fn()} />);
  await screen.findByText("Anna Kowalska");
  people = async () => ({ users: [], more: false });
  fireEvent.change(screen.getByLabelText("Imię, nazwisko lub e-mail"), { target: { value: "zen & x" } });
  expect(await screen.findByText("Nie ma takiej osoby")).toBeTruthy();
  expect(calls()).toContain("/users?q=zen%20%26%20x");
});

it("an error can be tried again", async () => {
  people = async () => { throw new Error("Brak internetu"); };
  render(<AdminPanel onBack={vi.fn()} />);
  expect(await screen.findByText("Brak internetu")).toBeTruthy();
  people = async () => ({ users: [anna], more: true });
  fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
  expect(await screen.findByText(/To nie wszyscy/)).toBeTruthy();
});

it("the log names a deleted account", async () => {
  render(<AdminPanel onBack={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Dziennik" }));
  await waitFor(() => expect(screen.getByText("Podgląd konta: usunięte konto")).toBeTruthy());
});
