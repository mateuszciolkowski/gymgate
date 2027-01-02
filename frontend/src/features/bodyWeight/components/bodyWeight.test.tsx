// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { BodyWeightScreen } from "./BodyWeightScreen";

const auth = vi.hoisted(() => ({ bodyWeights: null as Array<{ date: string; kg: number }> | null, save: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { bodyWeights: auth.bodyWeights }, saveBodyWeight: auth.save }),
}));

const TODAY = "2026-12-18";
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

describe("BodyWeightScreen", () => {
  it("empty log: the first weight is set right there, with − and + or typed (ADR 141)", () => {
    render(<BodyWeightScreen onBack={vi.fn()} />);
    const input = screen.getByLabelText("Waga w kg") as HTMLInputElement;
    const plus = screen.getByRole("button", { name: "Zwiększ wagę o 0,5 kg" });
    fireEvent.click(plus);
    expect(input.value).toBe("75,5");
    fireEvent.change(input, { target: { value: "8" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz wagę" }));
    expect(screen.getByText("Podaj wagę od 20 do 400 kg (co 0,1 kg)")).toBeTruthy();
    expect(auth.save).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "82,3" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz wagę" }));
    expect(auth.save).toHaveBeenCalledWith({ date: "2026-12-18", kg: 82.3 });
  });

  it("old last entry: the stale note; entries newest first; a dot on each entry only", () => {
    auth.bodyWeights = [{ date: "2026-10-01", kg: 82 }, { date: "2026-11-01", kg: 80.4 }];
    const { container } = render(<BodyWeightScreen onBack={vi.fn()} />);
    expect(screen.getByTestId("body-weight-stale").textContent).toContain("Ostatni wpis 47 dni temu. Wyniki liczone z wagi mogą być niedokładne.");
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["01.11.2026: 80,4 kg", "01.10.2026: 82 kg"]);
    expect(container.querySelectorAll("circle")).toHaveLength(2);
  });

  it("recent entry: no stale note; tapping an entry edits that day", () => {
    auth.bodyWeights = [{ date: "2026-12-01", kg: 81 }, { date: "2026-12-17", kg: 80 }];
    render(<BodyWeightScreen onBack={vi.fn()} />);
    expect(screen.queryByTestId("body-weight-stale")).toBeNull();
    fireEvent.click(screen.getByText("01.12.2026: 81 kg"));
    fireEvent.change(dialog().getByLabelText("Waga w kg"), { target: { value: "81.5" } });
    fireEvent.click(dialog().getByText("Zapisz"));
    expect(auth.save).toHaveBeenCalledWith({ date: "2026-12-01", kg: 81.5 });
  });

  it("delete hides the entry, Cofnij keeps it, otherwise it sends kg: null", () => {
    auth.bodyWeights = [{ date: "2026-12-17", kg: 80 }];
    render(<BodyWeightScreen onBack={vi.fn()} />);
    fireEvent.click(screen.getByLabelText("Usuń wpis 17.12.2026"));
    expect(screen.queryByText("17.12.2026: 80 kg")).toBeNull();
    fireEvent.click(screen.getByText("Cofnij"));
    expect(screen.getByText("17.12.2026: 80 kg")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Usuń wpis 17.12.2026"));
    act(() => vi.advanceTimersByTime(5000));
    expect(auth.save).toHaveBeenCalledWith({ date: "2026-12-17", kg: null });
  });

  it("a weight typed for a day whose delete still waits for Cofnij is not deleted", () => {
    auth.bodyWeights = [{ date: "2026-12-17", kg: 80 }, { date: TODAY, kg: 81 }];
    auth.save.mockClear();
    render(<BodyWeightScreen onBack={vi.fn()} />);
    fireEvent.click(screen.getByLabelText(`Usuń wpis ${TODAY.split("-").reverse().join(".")}`));
    fireEvent.click(screen.getByText("Dodaj dzisiejszą wagę"));
    fireEvent.change(dialog().getByLabelText("Waga w kg"), { target: { value: "79" } });
    fireEvent.click(dialog().getByText("Zapisz"));
    act(() => vi.advanceTimersByTime(5000));
    expect(auth.save.mock.calls).toEqual([[{ date: TODAY, kg: 79 }]]);
  });
});
