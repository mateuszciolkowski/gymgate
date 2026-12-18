// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { BodyWeightCard } from "./BodyWeightCard";
import { BodyWeightScreen } from "./BodyWeightScreen";

const auth = vi.hoisted(() => ({ bodyWeights: null as Array<{ date: string; kg: number }> | null, save: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { bodyWeights: auth.bodyWeights }, saveBodyWeight: auth.save }),
}));

const dialog = () => within(screen.getByRole("dialog"));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  vi.setSystemTime(new Date(2026, 11, 18, 10));
  auth.save.mockReset().mockResolvedValue(undefined);
  auth.bodyWeights = null;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("BodyWeightCard", () => {
  it("empty log: only the prompt", () => {
    render(<BodyWeightCard onOpenHistory={vi.fn()} />);
    expect(screen.getByTestId("body-weight-card").textContent).toBe("Dodaj dzisiejszą wagęHistoria");
  });

  it("no entry today: the prompt and the last entry", () => {
    auth.bodyWeights = [{ date: "2026-12-15", kg: 80.4 }];
    render(<BodyWeightCard onOpenHistory={vi.fn()} />);
    expect(screen.getByText("Dodaj dzisiejszą wagę")).toBeTruthy();
    expect(screen.getByText("Ostatnio: 80,4 kg · 3 dni temu")).toBeTruthy();
  });

  it("entry today: its kg and Zmień; Historia opens the screen", () => {
    auth.bodyWeights = [{ date: "2026-12-18", kg: 80.4 }];
    const onOpenHistory = vi.fn();
    render(<BodyWeightCard onOpenHistory={onOpenHistory} />);
    expect(screen.getByText("Dziś: 80,4 kg")).toBeTruthy();
    expect(screen.getByText("Zmień")).toBeTruthy();
    fireEvent.click(screen.getByText("Historia"));
    expect(onOpenHistory).toHaveBeenCalled();
  });

  it("dialog: refuses a bad weight, saves today's kg prefilled from the last entry", () => {
    auth.bodyWeights = [{ date: "2026-12-15", kg: 80.4 }];
    render(<BodyWeightCard onOpenHistory={vi.fn()} />);
    fireEvent.click(screen.getByText("Dodaj dzisiejszą wagę"));
    const input = dialog().getByLabelText("Waga w kg") as HTMLInputElement;
    expect(input.value).toBe("80,4");
    fireEvent.change(input, { target: { value: "80,45" } });
    fireEvent.click(dialog().getByText("Zapisz"));
    expect(dialog().getByText("Podaj wagę od 20 do 400 kg (co 0,1 kg)")).toBeTruthy();
    expect(auth.save).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "79,8" } });
    fireEvent.click(dialog().getByText("Zapisz"));
    expect(auth.save).toHaveBeenCalledWith({ date: "2026-12-18", kg: 79.8 });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("BodyWeightScreen", () => {
  it("empty log: the empty state and the add button", () => {
    render(<BodyWeightScreen onBack={vi.fn()} />);
    expect(screen.getByText("Nie masz jeszcze wpisów wagi.")).toBeTruthy();
    expect(screen.getByText("Dodaj dzisiejszą wagę")).toBeTruthy();
  });

  it("old last entry: the stale note; entries newest first; a dot on each entry only", () => {
    auth.bodyWeights = [{ date: "2026-10-01", kg: 82 }, { date: "2026-11-01", kg: 80.4 }];
    const { container } = render(<BodyWeightScreen onBack={vi.fn()} />);
    expect(screen.getByTestId("body-weight-stale").textContent).toContain("Ostatni wpis 47 dni temu — wyniki liczone z wagi mogą być niedokładne.");
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["01.11.2026 — 80,4 kg", "01.10.2026 — 82 kg"]);
    expect(container.querySelectorAll("circle")).toHaveLength(2);
  });

  it("recent entry: no stale note; tapping an entry edits that day", () => {
    auth.bodyWeights = [{ date: "2026-12-01", kg: 81 }, { date: "2026-12-17", kg: 80 }];
    render(<BodyWeightScreen onBack={vi.fn()} />);
    expect(screen.queryByTestId("body-weight-stale")).toBeNull();
    fireEvent.click(screen.getByText("01.12.2026 — 81 kg"));
    fireEvent.change(dialog().getByLabelText("Waga w kg"), { target: { value: "81.5" } });
    fireEvent.click(dialog().getByText("Zapisz"));
    expect(auth.save).toHaveBeenCalledWith({ date: "2026-12-01", kg: 81.5 });
  });

  it("delete hides the entry, Cofnij keeps it, otherwise it sends kg: null", () => {
    auth.bodyWeights = [{ date: "2026-12-17", kg: 80 }];
    render(<BodyWeightScreen onBack={vi.fn()} />);
    fireEvent.click(screen.getByLabelText("Usuń wpis 17.12.2026"));
    expect(screen.queryByText("17.12.2026 — 80 kg")).toBeNull();
    fireEvent.click(screen.getByText("Cofnij"));
    expect(screen.getByText("17.12.2026 — 80 kg")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Usuń wpis 17.12.2026"));
    act(() => vi.advanceTimersByTime(5000));
    expect(auth.save).toHaveBeenCalledWith({ date: "2026-12-17", kg: null });
  });
});
