// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "@/utils/gymPhoto";
import { WorkoutItemHeader } from "@/features/workouts/components/workout-detail/WorkoutItemHeader";
import type { WorkoutItem } from "@/types";

vi.mock("@/utils/gymPhoto", async (original) => ({
  ...(await original<typeof import("@/utils/gymPhoto")>()),
  loadGymPhoto: vi.fn(),
  saveGymPhoto: vi.fn(),
  deleteGymPhoto: vi.fn(),
  shrinkPhoto: vi.fn(),
}));

const item = { id: "i1", exerciseId: "e1", exercise: { id: "e1", name: "Wyciskanie", muscleGroups: [], photos: [{ id: "p1", photoStage: "START", photoUrl: "a.jpeg" }] }, sets: [] } as unknown as WorkoutItem;
const renderMenu = (gymId?: string) => {
  render(<WorkoutItemHeader item={item} gymId={gymId} exerciseNumber={1} targetSets={3} isExpanded canEdit canSwap={false} onOpenSwap={() => {}} onDelete={() => {}} />);
  click("Więcej akcji");
};
const openOwn = () => {
  renderMenu("g1");
  click("Moje zdjęcie");
};
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("own photo of a machine (#502)", () => {
  afterEach(cleanup);
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.loadGymPhoto).mockResolvedValue(null);
  });

  it("without a gym the menu has no own photo", () => {
    renderMenu();
    expect(screen.queryByRole("button", { name: "Moje zdjęcie" })).toBeNull();
  });

  it("the photo of the exercise stays the same everywhere; the own one is read only once opened (#656)", async () => {
    renderMenu("g1");
    expect(api.loadGymPhoto).not.toHaveBeenCalled();
    click("Moje zdjęcie");
    expect(await screen.findByRole("button", { name: "Dodaj zdjęcie" })).toBeTruthy();
    expect(api.loadGymPhoto).toHaveBeenCalledWith("e1", "g1");
    cleanup();
    renderMenu("g1");
    click("Zamknij");
    click("Pokaż zdjęcie");
    expect(screen.queryByRole("button", { name: "Moje zdjęcie" })).toBeNull();
  });

  it("adds a photo, then deletes it after a question", async () => {
    vi.mocked(api.shrinkPhoto).mockResolvedValue("/9j/small");
    vi.mocked(api.saveGymPhoto).mockResolvedValue("/9j/small");
    openOwn();
    await screen.findByRole("button", { name: "Dodaj zdjęcie" });
    fireEvent.change(screen.getByLabelText("Plik ze zdjęciem"), { target: { files: [new File(["x"], "m.jpg", { type: "image/jpeg" })] } });
    expect((await screen.findByAltText("Moje zdjęcie maszyny")).getAttribute("src")).toBe("data:image/jpeg;base64,/9j/small");
    expect(api.saveGymPhoto).toHaveBeenCalledWith("e1", "g1", "/9j/small");
    click("Usuń");
    expect(api.deleteGymPhoto).not.toHaveBeenCalled();
    click("Usuń zdjęcie");
    await waitFor(() => expect(screen.queryByAltText("Moje zdjęcie maszyny")).toBeNull());
    expect(api.deleteGymPhoto).toHaveBeenCalledWith("e1", "g1");
  });

  it("without a network says so and tries again; a failed delete keeps the photo", async () => {
    vi.mocked(api.loadGymPhoto).mockRejectedValueOnce(new Error("Brak połączenia")).mockResolvedValue("/9j/old");
    vi.mocked(api.deleteGymPhoto).mockRejectedValue(new Error("Brak połączenia"));
    openOwn();
    expect((await screen.findByRole("alert")).textContent).toContain("Brak połączenia");
    click("Spróbuj ponownie");
    await screen.findByAltText("Moje zdjęcie maszyny");
    click("Usuń");
    click("Usuń zdjęcie");
    expect((await screen.findByRole("alert")).textContent).toContain("Brak połączenia");
    expect(screen.getByAltText("Moje zdjęcie maszyny")).toBeTruthy();
  });
});
