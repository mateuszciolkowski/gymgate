// @vitest-environment jsdom
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { WorkoutEditModal } from "./WorkoutEditModal";

// 00:40 Polish summer time is still the previous day in UTC: the case of issue #189.
beforeAll(() => {
  vi.stubEnv("TZ", "Europe/Warsaw");
});
afterAll(() => {
  vi.unstubAllEnvs();
});

const initial = () => ({
  workoutName: "Klatka",
  gymName: "CityFit",
  workoutDate: "2026-07-14T22:40:00.000Z",
});

const setup = () => {
  const onSave = vi.fn().mockResolvedValue(undefined);
  render(<WorkoutEditModal isOpen onClose={vi.fn()} isCompleted={false} initialData={initial()} onSave={onSave} />);
  return onSave;
};

describe("WorkoutEditModal", () => {
  it("shows the local day, not the UTC day, and keeps the stored instant when the day is unchanged", async () => {
    const onSave = setup();
    expect((screen.getByDisplayValue("2026-07-15") as HTMLInputElement).type).toBe("date");
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0].workoutDate).toBe("2026-07-14T22:40:00.000Z");
  });

  it("a moved day keeps the original local time of day", async () => {
    const onSave = setup();
    fireEvent.change(screen.getByDisplayValue("2026-07-15"), { target: { value: "2026-07-01" } });
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0].workoutDate).toBe("2026-06-30T22:40:00.000Z");
  });

  it("sends emptied name and gym as empty strings so they are cleared (D-23)", async () => {
    const onSave = setup();
    fireEvent.change(screen.getByDisplayValue("Klatka"), { target: { value: "  " } });
    fireEvent.change(screen.getByDisplayValue("CityFit"), { target: { value: "" } });
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0]).toMatchObject({ workoutName: "", gymName: "" });
  });
});
