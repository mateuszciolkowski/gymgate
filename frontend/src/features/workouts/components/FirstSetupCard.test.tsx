// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { loadBodyGender, loadProgressionSettings, loadRestEnabled, loadRestSeconds, loadWeightStep, loadWeightTracking } from "@/utils/progressionStore";
import { FirstSetupCard } from "./FirstSetupCard";

const api = vi.hoisted(() => ({ request: vi.fn<(...args: unknown[]) => Promise<object>>(async () => ({})) }));
vi.mock("@/utils/account", () => ({ accountRequest: api.request, isRetryable: () => false }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1", weeklyGoals: null }, refreshUser: vi.fn(async () => {}) }) }));

const tap = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("FirstSetupCard (ADR 103)", () => {
  beforeEach(() => {
    localStorage.clear();
    api.request.mockClear();
  });
  afterEach(cleanup);

  it("one tap keeps the defaults and saves nothing", () => {
    const onDone = vi.fn();
    render(<FirstSetupCard onDone={onDone} />);
    tap("Zostaw domyślne");
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(localStorage.length).toBe(0);
    expect(api.request).not.toHaveBeenCalled();
  });

  it("every answer lands in the settings, the goal on the account", () => {
    const onDone = vi.fn();
    render(<FirstSetupCard onDone={onDone} />);
    for (const name of ["Ustaw po swojemu", "4 treningi", "Tak", "120 s", "5 kg", "Tak", "Kobieta"]) tap(name);
    expect(onDone).toHaveBeenCalledTimes(1);
    const [path, method, body] = api.request.mock.calls[0]! as [string, string, { weeklyGoals: Array<{ goal: number }> }];
    expect([path, method, body.weeklyGoals.at(-1)!.goal]).toEqual(["/me", "PATCH", 4]);
    expect([loadProgressionSettings().enabled, loadRestEnabled(), loadRestSeconds(), loadWeightStep(), loadWeightTracking(false), loadBodyGender()]).toEqual([true, true, 120, 5, true, "female"]);
  });

  it("skipping leaves the setting as it was, going back shows the answer", () => {
    render(<FirstSetupCard onDone={vi.fn()} />);
    for (const name of ["Ustaw po swojemu", "Pomiń", "Tak", "Pomiń", "Wstecz", "Wstecz"]) tap(name);
    expect(screen.getByRole("heading").textContent).toBe("Podpowiadać, kiedy dołożyć ciężar?");
    expect(screen.getByRole("button", { name: "Tak" }).getAttribute("aria-pressed")).toBe("true");
    expect(loadRestEnabled()).toBe(false);
    expect(api.request).not.toHaveBeenCalled();
  });
});
