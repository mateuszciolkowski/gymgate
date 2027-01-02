// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Workout } from "@/types";
import type { CoachTip, CoachTips } from "@/utils/coachTip";
import { ClientTip } from "./ClientTip";

vi.mock("@/utils/toast", () => ({ showToast: vi.fn() }));

let server: CoachTips;
const api = {
  tips: vi.fn(async () => server),
  saveTip: vi.fn(async (_client: string, id: string, tip: Omit<CoachTip, "at">) => (server = tip.weight || tip.reps || tip.note ? { [id]: { ...tip, at: "2027-01-02T10:00:00.000Z" } } : {})),
};
const exercise = { id: "s", name: "Przysiad", bodyweight: false, timed: false };
const noWorkouts: Workout[] = [];
const show = (workouts = noWorkouts, over = {}) => render(<ClientTip clientId="ola" api={api} exercise={{ ...exercise, ...over }} workouts={workouts} />);
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;

beforeEach(() => {
  server = {};
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const openForm = async () => {
  await waitFor(() => expect(button("Dodaj sugestię podopiecznemu").disabled).toBe(false));
  fireEvent.click(button("Dodaj sugestię podopiecznemu"));
};

it("sends a weight alone, then a note with it, and takes it back", async () => {
  show();
  await openForm();
  expect(button("Wyślij").disabled).toBe(true);
  type("Ciężar, kg", "62,5");
  fireEvent.click(button("Wyślij"));
  await waitFor(() => expect(screen.getByTestId("client-tip-waiting").textContent).toContain("62,5\u00a0kg"));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(api.saveTip).toHaveBeenLastCalledWith("ola", "s", { weight: 62.5, reps: null, note: null });
  fireEvent.click(screen.getByTestId("client-tip-waiting"));
  expect((screen.getByLabelText("Ciężar, kg") as HTMLInputElement).value).toBe("62,5");
  type("Notatka, jeśli chcesz", "Kolana na zewnątrz");
  fireEvent.click(button("Wyślij"));
  await screen.findByText("Kolana na zewnątrz");
  expect(api.saveTip).toHaveBeenLastCalledWith("ola", "s", { weight: 62.5, reps: null, note: "Kolana na zewnątrz" });
  fireEvent.click(screen.getByTestId("client-tip-waiting"));
  fireEvent.click(button("Usuń sugestię"));
  await screen.findByRole("button", { name: "Dodaj sugestię podopiecznemu" });
  expect(api.saveTip).toHaveBeenLastCalledWith("ola", "s", { weight: null, reps: null, note: null });
});

it("a wrong number is not sent; a failed send keeps what was typed", async () => {
  show();
  await openForm();
  type("Powtórzenia", "2,5");
  fireEvent.click(button("Wyślij"));
  expect((await screen.findByRole("alert")).textContent).toBe("Podaj ciężar większy od 0 i całą liczbę powtórzeń");
  expect(api.saveTip).not.toHaveBeenCalled();
  api.saveTip.mockRejectedValueOnce(new Error("Brak połączenia"));
  type("Powtórzenia", "8");
  fireEvent.click(button("Wyślij"));
  await screen.findByText("Brak połączenia");
  expect((screen.getByLabelText("Powtórzenia") as HTMLInputElement).value).toBe("8");
});

it("does not open over a message it could not load; the next try does", async () => {
  api.tips.mockRejectedValueOnce(new Error("Brak połączenia"));
  show();
  await screen.findByText("Brak połączenia");
  expect(screen.queryByRole("button", { name: "Dodaj sugestię podopiecznemu" })).toBeNull();
  fireEvent.click(button("Spróbuj ponownie"));
  await openForm();
  expect(screen.getByRole("dialog")).toBeTruthy();
});

it("after the workout the button is back with an empty form and the last sets; an exercise done for time has only the note", async () => {
  server = { s: { weight: 60, reps: 8, note: null, at: "2027-01-02T10:00:00.000Z" } };
  const done = [{ status: "COMPLETED", createdAt: "2027-01-03T10:00:00.000Z", items: [{ exerciseId: "s", sets: [{ setNumber: 1, weight: "60", repetitions: 8 }] }] }] as unknown as Workout[];
  const { unmount } = show(done);
  await openForm();
  expect((screen.getByLabelText("Ciężar, kg") as HTMLInputElement).value).toBe("");
  expect(screen.getByText(/^Ostatnio 60/)).toBeTruthy();
  unmount();
  server = {};
  show(noWorkouts, { timed: true });
  await openForm();
  expect(screen.queryByLabelText("Powtórzenia")).toBeNull();
  expect(screen.getByLabelText("Notatka")).toBeTruthy();
});
