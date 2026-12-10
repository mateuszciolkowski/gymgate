// @vitest-environment jsdom
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { WorkoutFormModal } from "./WorkoutFormModal";

vi.mock("@/contexts/data", () => ({ useData: () => ({ plans: [] }) }));

beforeAll(() => {
  vi.stubEnv("TZ", "Europe/Warsaw");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-07-14T22:30:00Z"));
});
afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("WorkoutFormModal", () => {
  it("00:30 Polish time: today is the default day and is sent with the current local time (issue #189)", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<WorkoutFormModal onClose={vi.fn()} onSubmit={onSubmit} />);
    const input = document.getElementById("workout-date-input") as HTMLInputElement;
    expect(input.value).toBe("2026-07-15");
    expect(input.max).toBe("2026-07-15");
    expect(screen.getByText("15 lipca 2026")).toBeTruthy();
    fireEvent.click(screen.getByText("Rozpocznij"));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].workoutDate).toBe("2026-07-14T22:30:00.000Z");
  });
});
