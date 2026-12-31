// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { GymMachine } from "@/utils/gymMachines";
import * as api from "@/utils/gymMachines";
import { photoWithThumb } from "@/utils/gymPhoto";
import { MyMachinesScreen } from "./MyMachinesScreen";

const world = vi.hoisted(() => ({ rows: [] as unknown[], workouts: [] as unknown[], ready: [] as unknown[] }));
const exercises = [
  { id: "face", name: "Face pulls", equipment: "CABLE" },
  { id: "cross", name: "Krzyżowanie linek wyciągu", equipment: "CABLE" },
  { id: "curl", name: "Uginanie nóg siedząc", equipment: "MACHINE" },
  { id: "squat", name: "Przysiad", equipment: "FREE_WEIGHT" },
];
vi.mock("@/contexts/data", () => ({ useData: () => ({ workouts: world.workouts, exercises }) }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { defaultGymId: "home" } }) }));
vi.mock("@/utils/gyms", () => ({ useGyms: () => [{ id: "home", name: "Dom" }] }));
vi.mock("@/utils/gymMachines", () => ({
  useGymMachines: () => world.rows,
  addGymMachine: vi.fn(async () => ({ id: "new" })),
  updateGymMachine: vi.fn(async () => {}),
  deleteGymMachine: vi.fn(async () => {}),
  loadReadyMachines: async () => world.ready,
  loadMachinePhoto: vi.fn(async () => null),
  saveMachinePhoto: vi.fn(async () => {}),
}));
vi.mock("@/utils/gymPhoto", () => ({ loadGymPhoto: vi.fn(async () => null), photoSrc: (s: string) => `data:${s}`, photoWithThumb: vi.fn(async () => ({ image: "big", thumb: "small" })) }));

const item = (exerciseId: string, weight: number) => ({ exerciseId, orderInWorkout: 1, gymMachineId: null, sets: [{ id: exerciseId, setNumber: 1, weight: String(weight), repetitions: 10 }] });
const row = (over: Partial<GymMachine>): GymMachine => ({ id: "n", gymId: "home", name: "Brama wąska", ordinary: true, station: "cable", exerciseIds: [], thumb: null, ...over });

describe("Moje maszyny (ADR 165)", () => {
  beforeEach(() => {
    world.rows = [];
    world.workouts = [{ id: "w", status: "COMPLETED", gymId: "home", workoutDate: "2026-12-20T10:00:00.000Z", items: [item("face", 20), item("cross", 25), item("curl", 45), item("squat", 100)] }];
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("says what will be here before the first machine", () => {
    world.workouts = [];
    render(<MyMachinesScreen onBack={() => {}} />);
    expect(screen.getByText("Tu zobaczysz swoje maszyny")).toBeTruthy();
  });

  it("by gym: shared equipment apart from machines of one exercise; by exercise: its machines", () => {
    render(<MyMachinesScreen onBack={() => {}} />);
    const text = screen.getByTestId("machines-gym-home").textContent!;
    expect(text).toContain("Do wielu ćwiczeńBrama2 ćwiczenia: ");
    expect(text).toContain("Do jednego ćwiczeniaUginanie nóg siedzącOstatnio 45 kg × 10");
    expect(text).not.toContain("Przysiad");
    fireEvent.click(screen.getByText("Ćwiczenia"));
    expect(screen.getByTestId("machines-exercise-face").textContent).toContain("Face pullsBramaDom · 20 kg × 10");
  });

  it("naming the ordinary machine makes its row; no workout is touched", async () => {
    render(<MyMachinesScreen onBack={() => {}} />);
    fireEvent.click(screen.getByTestId("machine-o:home|cable"));
    fireEvent.click(screen.getByText("Nazwij"));
    fireEvent.click(screen.getByText("Brama wąska"));
    fireEvent.click(screen.getByText("Zapisz"));
    await waitFor(() => expect(api.addGymMachine).toHaveBeenCalledWith({ gymId: "home", name: "Brama wąska", ordinary: true, station: "cable" }));
  });

  it("the exercises of a machine can be changed, and the whole station is saved as no choice", async () => {
    world.rows = [row({})];
    render(<MyMachinesScreen onBack={() => {}} />);
    fireEvent.click(screen.getByTestId("machine-m:n"));
    expect(screen.getByTestId("machine-uses").textContent).toContain("Zmień ćwiczenia (2)");
    fireEvent.click(screen.getByTestId("machine-uses"));
    const modal = within(screen.getByTestId("machine-modal"));
    expect(modal.queryByLabelText("Przysiad")).toBeNull();
    fireEvent.click(modal.getByLabelText("Uginanie nóg siedząc"));
    fireEvent.click(modal.getByLabelText("Krzyżowanie linek wyciągu"));
    fireEvent.click(screen.getByTestId("machine-uses-save"));
    await waitFor(() => expect(api.updateGymMachine).toHaveBeenLastCalledWith("n", { exerciseIds: ["face", "curl"] }));
    await waitFor(() => fireEvent.click(screen.getByTestId("machine-uses")));
    fireEvent.click(screen.getByTestId("machine-uses-save"));
    await waitFor(() => expect(api.updateGymMachine).toHaveBeenLastCalledWith("n", { exerciseIds: [] }));
  });

  it("a photo of a machine without a row makes the row first; a failure is said", async () => {
    render(<MyMachinesScreen onBack={() => {}} />);
    fireEvent.click(screen.getByTestId("machine-o:home|ex:curl"));
    const file = new File(["x"], "a.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Plik ze zdjęciem"), { target: { files: [file] } });
    await waitFor(() => expect(api.saveMachinePhoto).toHaveBeenCalledWith("new", { image: "big", thumb: "small" }));
    expect(api.addGymMachine).toHaveBeenCalledWith({ gymId: "home", name: "Uginanie nóg siedząc", ordinary: true, station: "ex:curl" });
    vi.mocked(photoWithThumb).mockRejectedValueOnce(new Error("Nie udało się odczytać tego zdjęcia. Wybierz inne."));
    fireEvent.change(screen.getByLabelText("Plik ze zdjęciem"), { target: { files: [file] } });
    expect((await screen.findByRole("alert")).textContent).toContain("Wybierz inne");
  });

  it("deleting asks first and says the workouts stay", async () => {
    world.rows = [row({})];
    render(<MyMachinesScreen onBack={() => {}} />);
    fireEvent.click(screen.getByTestId("machine-m:n"));
    fireEvent.click(screen.getByText("Usuń nazwę i zdjęcie"));
    expect(screen.getByText("Treningi i wyniki zostają.")).toBeTruthy();
    fireEvent.click(screen.getByText("Usuń"));
    await waitFor(() => expect(api.deleteGymMachine).toHaveBeenCalledWith("n"));
  });

  it("a machine without a photo can take the name and photo of a ready one; one with a photo is not asked (ADR 167)", async () => {
    world.ready = [{ id: "r1", gymId: "home", name: "Brama przy oknie", station: "cable", exerciseIds: [], thumb: "small" }];
    const { unmount } = render(<MyMachinesScreen onBack={() => {}} />);
    fireEvent.click(screen.getByTestId("machine-o:home|cable"));
    fireEvent.click(await screen.findByTestId("machine-ready"));
    fireEvent.click(screen.getByTestId("ready-r1"));
    await waitFor(() => expect(api.addGymMachine).toHaveBeenCalledWith({ gymId: "home", name: "Brama przy oknie", ordinary: true, station: "cable", sharedId: "r1", thumb: "small" }));
    unmount();
    world.rows = [row({ thumb: "own" })];
    render(<MyMachinesScreen onBack={() => {}} />);
    fireEvent.click(screen.getByTestId("machine-m:n"));
    await waitFor(() => expect(api.loadMachinePhoto).toHaveBeenCalled());
    expect(screen.queryByTestId("machine-ready")).toBeNull();
    world.ready = [];
  });
});
