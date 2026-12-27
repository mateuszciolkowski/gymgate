// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { LiftedFact } from "./LiftedFact";

const workout = (weight: string) => [{ status: "COMPLETED", workoutDate: "2026-12-26T12:00:00", items: [{ exercise: { name: "Przysiad" }, sets: [{ weight, repetitions: 10 }] }] }];

describe("LiftedFact (ADR 120)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 29, 12));
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("one sentence; a tap shows the kilograms against the same thing", () => {
    render(<LiftedFact workouts={workout("20")} unit="kg" />);
    const card = screen.getByTestId("lifted-fact");
    expect(card.textContent).toContain("Ciekawostka · ostatnie 7 dniUdało się podnieść");
    fireEvent.click(card);
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText("Ostatnie 7 dni")).toBeTruthy();
    expect(dialog.getByText("200 kg")).toBeTruthy();
  });

  it("only every fourth day", () => {
    vi.setSystemTime(new Date(2026, 11, 30, 12));
    render(<LiftedFact workouts={workout("20")} unit="kg" />);
    expect(screen.queryByTestId("lifted-fact")).toBeNull();
  });

  it("nothing without lifted weight", () => {
    render(<LiftedFact workouts={workout("0")} unit="kg" />);
    expect(screen.queryByTestId("lifted-fact")).toBeNull();
  });
});
