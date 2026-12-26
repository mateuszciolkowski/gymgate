// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "@/utils/gymPhoto";
import { ExercisePhotoButton } from "./ExercisePhotoButton";

vi.mock("@/utils/gymPhoto", async (original) => ({
  ...(await original<typeof import("@/utils/gymPhoto")>()),
  loadGymPhoto: vi.fn(),
  saveGymPhoto: vi.fn(),
  deleteGymPhoto: vi.fn(),
  shrinkPhoto: vi.fn(),
}));

const photos = [{ id: "p1", photoStage: "START", photoUrl: "a.jpeg" }];
const own = { exerciseId: "e1", gymId: "g1" };
const open = () => fireEvent.click(screen.getByRole("button", { name: "Pokaż zdjęcie" }));
const openOwn = () => {
  render(<ExercisePhotoButton photos={photos} exerciseName="Wyciskanie" own={own} />);
  open();
  fireEvent.click(screen.getByRole("button", { name: "Moje zdjęcie" }));
};
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("own photo of a machine (#502)", () => {
  afterEach(cleanup);
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.loadGymPhoto).mockResolvedValue(null);
  });

  it("outside a workout with a gym there is no tab, and no button without photos", () => {
    const { rerender } = render(<ExercisePhotoButton photos={photos} exerciseName="Wyciskanie" />);
    open();
    expect(screen.queryByRole("button", { name: "Moje zdjęcie" })).toBeNull();
    rerender(<ExercisePhotoButton photos={[]} exerciseName="Wyciskanie" />);
    expect(screen.queryByRole("button", { name: "Pokaż zdjęcie" })).toBeNull();
  });

  it("asks the server only once the tab is open; an exercise without photos opens on it", async () => {
    const { unmount } = render(<ExercisePhotoButton photos={photos} exerciseName="Wyciskanie" own={own} />);
    open();
    expect(api.loadGymPhoto).not.toHaveBeenCalled();
    unmount();
    render(<ExercisePhotoButton photos={[]} exerciseName="Moje" own={own} />);
    open();
    expect(await screen.findByRole("button", { name: "Dodaj zdjęcie" })).toBeTruthy();
    expect(api.loadGymPhoto).toHaveBeenCalledWith("e1", "g1");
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
