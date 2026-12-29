// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { hasUnsavedForm } from "@/utils/leaveGuard";
import { WorkoutEditModal } from "./WorkoutEditModal";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { isAdmin: false, defaultGymId: null } }) }));
vi.mock("@/contexts/data", () => ({ useData: () => ({ workouts: [] }) }));
vi.mock("@/utils/gyms", async (load) => ({
  ...(await load<typeof import("@/utils/gyms")>()),
  useGyms: () => [{ id: "g1", name: "Zdrofit", street: "Długa 3", city: "Gdańsk" }],
}));

// 00:40 Polish summer time is still the previous day in UTC: the case of issue #189.
beforeAll(() => {
  vi.stubEnv("TZ", "Europe/Warsaw");
});
afterAll(() => {
  vi.unstubAllEnvs();
});

afterEach(cleanup);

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
    fireEvent.change(screen.getByDisplayValue("Klatka"), { target: { value: "Plecy" } });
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
    fireEvent.click(screen.getByText("CityFit"));
    fireEvent.click(screen.getByText("✕ Bez siłowni"));
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0]).toMatchObject({ workoutName: "", gymName: "", gymId: null });
  });

  it("links a gym found by address; a typed name stays when nothing is picked (#249)", async () => {
    const onSave = setup();
    fireEvent.change(screen.getByDisplayValue("Klatka"), { target: { value: "Plecy" } });
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][0]).toMatchObject({ gymName: "CityFit", gymId: null });

    fireEvent.click(screen.getByText("CityFit"));
    fireEvent.change(screen.getByLabelText("Szukaj siłowni"), { target: { value: "gdansk dluga" } });
    fireEvent.click(screen.getByText("Długa 3, Gdańsk"));
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));
    expect(onSave.mock.calls[1][0]).toMatchObject({ gymName: "Zdrofit", gymId: "g1" });
  });

  it("a finished workout without a duration is not 'unsaved', and a new name does not invent one", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const data = { ...initial(), createdAt: "2026-07-14T22:40:00.000Z", durationSeconds: null };
    const { rerender } = render(<WorkoutEditModal isOpen={false} onClose={vi.fn()} isCompleted initialData={data as never} onSave={onSave} />);
    // On a computer another workout takes the place of this one while the window is closed.
    rerender(<WorkoutEditModal isOpen={false} onClose={vi.fn()} isCompleted initialData={{ ...data, workoutName: "Nogi" } as never} onSave={onSave} />);
    expect(hasUnsavedForm()).toBe(false);
    rerender(<WorkoutEditModal isOpen onClose={vi.fn()} isCompleted initialData={{ ...data, workoutName: "Nogi" } as never} onSave={onSave} />);
    fireEvent.change(screen.getByDisplayValue("Nogi"), { target: { value: "Plecy" } });
    fireEvent.click(screen.getByText("Zapisz zmiany"));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0]).not.toHaveProperty("durationSeconds");
  });

  it("'Licz do celu tygodnia' is sent only when it was changed (ADR 125)", async () => {
    const onSave = vi.fn();
    const data = { workoutName: "Brzuch", workoutDate: "2026-07-14T10:00:00.000Z", outsideGoal: true };
    render(<WorkoutEditModal isOpen onClose={vi.fn()} isCompleted={false} initialData={data} onSave={onSave} />);
    const goal = screen.getByRole("switch", { name: "Licz do celu tygodnia" });
    expect(goal.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(goal);
    fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));
    await vi.waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    expect(onSave.mock.calls[0]![0]).toMatchObject({ outsideGoal: false });
    cleanup();

    render(<WorkoutEditModal isOpen onClose={vi.fn()} isCompleted={false} initialData={data} onSave={onSave} />);
    fireEvent.change(screen.getByDisplayValue("Brzuch"), { target: { value: "Brzuch 2" } });
    fireEvent.click(screen.getByRole("button", { name: "Zapisz zmiany" }));
    await vi.waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));
    expect(onSave.mock.calls[1]![0]).not.toHaveProperty("outsideGoal");
  });
});
