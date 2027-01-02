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

it("sends own words alone, then a weight with them, and takes it back", async () => {
  show();
  await waitFor(() => expect(api.tips).toHaveBeenCalled());
  expect(button("Wyślij").disabled).toBe(true);
  type("Uwaga", "Kolana na zewnątrz");
  fireEvent.click(button("Wyślij"));
  await screen.findByText(/^Wysłano .*czeka na trening/);
  expect(api.saveTip).toHaveBeenLastCalledWith("ola", "s", { weight: null, reps: null, note: "Kolana na zewnątrz" });
  type("Ciężar, kg", "62,5");
  fireEvent.click(button("Wyślij zmianę"));
  await waitFor(() => expect(api.saveTip).toHaveBeenLastCalledWith("ola", "s", { weight: 62.5, reps: null, note: "Kolana na zewnątrz" }));
  await waitFor(() => expect(button("Cofnij wiadomość").disabled).toBe(false));
  fireEvent.click(button("Cofnij wiadomość"));
  await screen.findByText("Podopieczny zobaczy to raz, przy tym ćwiczeniu");
  expect((screen.getByLabelText("Uwaga") as HTMLTextAreaElement).value).toBe("");
});

it("a wrong number is not sent; a failed send keeps what was typed", async () => {
  show();
  await waitFor(() => expect(api.tips).toHaveBeenCalled());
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

it("a used message leaves an empty form; an exercise done for time has only the words", async () => {
  server = { s: { weight: 60, reps: 8, note: null, at: "2027-01-02T10:00:00.000Z" } };
  const done = [{ status: "COMPLETED", createdAt: "2027-01-03T10:00:00.000Z", items: [{ exerciseId: "s", sets: [{}] }] }] as unknown as Workout[];
  const { unmount } = show(done);
  await screen.findByText(/^Poprzednia wiadomość/);
  expect((screen.getByLabelText("Ciężar, kg") as HTMLInputElement).value).toBe("");
  unmount();
  show(noWorkouts, { timed: true });
  expect(screen.queryByLabelText("Powtórzenia")).toBeNull();
  expect(screen.getByLabelText("Uwaga")).toBeTruthy();
});
