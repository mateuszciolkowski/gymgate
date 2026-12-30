// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ApiResponseError } from "@/utils/account";
import { computeWorkoutSummary } from "@/utils/workoutSummary";
import { SharedWorkoutPage } from "./SharedWorkoutPage";
import { SharePanel } from "./SharePanel";

const api = vi.hoisted(() => vi.fn());
vi.mock("@/utils/account", async (original) => ({ ...(await original<object>()), apiRequest: api }));
const toast = vi.hoisted(() => vi.fn());
vi.mock("@/utils/toast", () => ({ showToast: toast }));

const button = (name: string) => screen.findByRole("button", { name });
const LINK = `${window.location.origin}/trening/abc`;

beforeEach(() => vi.resetAllMocks());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

describe("SharePanel (#661, ADR 156)", () => {
  const panel = () => render(<SharePanel workoutId="w1" workout={{ name: "Push", date: "2026-12-30T12:00:00Z" }} summary={computeWorkoutSummary([], 60)} />);

  it("makes a link on a tap, sends it and switches it off", async () => {
    api.mockImplementation(async (_url: string, method: string) => (method === "POST" ? { token: "abc" } : null));
    const share = vi.fn(async () => {});
    vi.stubGlobal("navigator", { share });
    panel();
    expect(screen.queryByTestId("share-link")).toBeNull();
    expect(api).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("/api/shares/workouts/w1"), "GET");
    fireEvent.click(await button("Utwórz link"));
    expect((await screen.findByTestId("share-link")).textContent).toBe(LINK);
    fireEvent.click(await button("Wyślij link"));
    await vi.waitFor(() => expect(share).toHaveBeenCalledWith({ url: LINK }));
    await vi.waitFor(() => expect((screen.getByRole("button", { name: "Wyłącz link" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(await button("Wyłącz link"));
    expect(await button("Utwórz link")).toBeTruthy();
    expect(api).toHaveBeenLastCalledWith(expect.stringContaining("/api/shares/workouts/w1"), "DELETE");
  });

  it("shows a link made before, and says when the server does not have the workout yet", async () => {
    api.mockResolvedValueOnce({ token: "abc" });
    const { unmount } = panel();
    expect((await screen.findByTestId("share-link")).textContent).toBe(LINK);
    unmount();
    api.mockResolvedValueOnce(null).mockRejectedValueOnce(new ApiResponseError("Trening nie znaleziony", 404));
    panel();
    fireEvent.click(await button("Utwórz link"));
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith("Ten trening jeszcze się zapisuje. Spróbuj za chwilę."));
  });
});

describe("SharedWorkoutPage", () => {
  const answer = (status: number, body: unknown) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));

  it("shows the workout without warm-ups and invites to the app", async () => {
    window.history.replaceState(null, "", "/trening/abc");
    const set = (weight: number, repetitions: number, over = {}) => ({ weight, repetitions, durationSeconds: null, warmUp: false, ...over });
    answer(200, { success: true, data: { firstName: "Ola", name: "Push", date: "2026-12-30", durationSeconds: 3300, exercises: [
      { name: "Wyciskanie", record: true, sets: [set(40, 10, { warmUp: true }), set(80, 8), set(80, 8)] },
      { name: "Plank", record: false, sets: [set(0, 0, { durationSeconds: 45 })] },
      { name: "Tylko rozgrzewka", record: false, sets: [set(20, 10, { warmUp: true })] },
    ] } });
    render(<SharedWorkoutPage />);
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe("Ola ma trening za sobą");
    expect(screen.getByText("Push · 30 grudnia 2026 · 55 min")).toBeTruthy();
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Wyciskanie2 × 8 · 80 kgRekord", "Plank0:45"]);
    expect(screen.getByTestId("lifted-row").textContent).toMatch(/1\s280\skg/);
    expect(screen.getByRole("button", { name: "Trenuj z GymGate" })).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/api\/shares\/abc$/));
  });

  it("says that a link does not work", async () => {
    answer(404, { success: false });
    render(<SharedWorkoutPage />);
    expect((await screen.findByRole("alert")).textContent).toBe("Ten link nie działa. Mógł zostać wyłączony.");
  });
});
