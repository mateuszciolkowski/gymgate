import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { eq } from "drizzle-orm";
import * as ImagePicker from "expo-image-picker";
import { addItem, addSet, completeWorkout, createGym, createMachine, createWorkout, listMachines, requireItem } from "@/db/repositories";
import { exercises, outbox } from "@/db/schema";
import { seedExercise, setupWorld } from "@/db/testing";
import type { Ctx, Db } from "@/db/types";
import { renderThemed } from "@/ui/testUtils";
import { MyMachinesScreen } from "./MyMachinesScreen";

let mockWorld: { db: Db; ctx: Ctx };
const mockApi = { get: jest.fn(), put: jest.fn() };
const mockSession = { session: { api: mockApi } };
const mockSyncNow = jest.fn(async () => {});
jest.mock("expo-router", () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock("@/providers", () => {
  const { useEffect, useReducer } = jest.requireActual("react");
  const readers = new Set<() => void>();
  return {
    useAction: () => (fn: (ctx: Ctx) => unknown) => {
      const result = fn(mockWorld.ctx);
      readers.forEach((again) => again());
      return result;
    },
    useDb: () => ({ db: mockWorld.db }),
    useDbQuery: (read: (db: Db) => unknown) => {
      const [, again] = useReducer((n: number) => n + 1, 0);
      useEffect(() => (readers.add(again), () => void readers.delete(again)), []);
      return read(mockWorld.db);
    },
    useSession: () => mockSession,
    useSync: () => ({ engine: { syncNow: mockSyncNow } }),
  };
});
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn(), launchCameraAsync: jest.fn(), requestCameraPermissionsAsync: jest.fn() }));
const mockCrop = jest.fn();
jest.mock("expo-image-manipulator", () => {
  const context = (kind: string): object => ({
    resize: () => context(kind),
    crop: (area: object) => (mockCrop(area), context("thumb")),
    renderAsync: async () => ({ saveAsync: async () => ({ base64: `/9j/${kind}` }) }),
  });
  return { SaveFormat: { JPEG: "jpeg" }, ImageManipulator: { manipulate: () => context("image") } };
});

const seed = (id: string, name: string, equipment: string) => {
  seedExercise(mockWorld.db, id, name);
  mockWorld.db.update(exercises).set({ equipment }).where(eq(exercises.id, id)).run();
};
let gymId: string;

describe("Moje maszyny (ADR 165)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockApi.get.mockResolvedValue({ data: null });
    mockWorld = setupWorld();
    gymId = createGym(mockWorld.ctx, { name: "Dom" }).id;
    seed("face", "Face pulls", "CABLE");
    seed("cross", "Krzyżowanie linek wyciągu", "CABLE");
    seed("curl", "Uginanie nóg siedząc", "MACHINE");
    seed("squat", "Przysiad", "FREE_WEIGHT");
  });
  const train = () => {
    const w = createWorkout(mockWorld.ctx, { workoutDate: "2026-12-20T12:00:00.000Z", gymId });
    for (const [id, weight] of [["face", 20], ["cross", 25], ["curl", 45], ["squat", 100]] as const) addSet(mockWorld.ctx, addItem(mockWorld.ctx, w.id, id).id, { weight, repetitions: 10 });
    completeWorkout(mockWorld.ctx, w.id, 100);
  };

  it("says what will be here before the first machine", async () => {
    await renderThemed(<MyMachinesScreen />);
    expect(screen.getByText("Tu zobaczysz swoje maszyny")).toBeOnTheScreen();
  });

  it("by gym: shared equipment apart from machines of one exercise; by exercise: its machines", async () => {
    train();
    await renderThemed(<MyMachinesScreen />);
    const gym = screen.getByTestId(`machines-gym-${gymId}`);
    expect(gym).toHaveTextContent(/Do wielu ćwiczeńBrama2 ćwiczenia: .*Do jednego ćwiczeniaUginanie nóg siedzącOstatnio 45 kg × 10/);
    expect(gym).not.toHaveTextContent(/Przysiad/);
    await fireEvent.press(screen.getByTestId("machines-view-exercises"));
    expect(screen.getByTestId("machines-exercise-face")).toHaveTextContent(/Face pullsBramaDom · 20 kg × 10/);
  });

  it("naming the ordinary machine makes its row; no workout is touched", async () => {
    train();
    await renderThemed(<MyMachinesScreen />);
    await fireEvent.press(screen.getByTestId(`machine-o:${gymId}|cable`));
    await fireEvent.press(screen.getByTestId("machine-rename"));
    await fireEvent.press(screen.getByTestId("machine-name-Brama wąska"));
    await fireEvent.press(screen.getByTestId("machine-name-save"));
    expect(listMachines(mockWorld.db)).toEqual([expect.objectContaining({ name: "Brama wąska", ordinary: true, station: "cable", exerciseIds: [] })]);
  });

  it("the exercises of a machine can be changed, and the whole station is saved as no choice", async () => {
    train();
    createMachine(mockWorld.ctx, { gymId, name: "Brama wąska", ordinary: true, station: "cable" });
    await renderThemed(<MyMachinesScreen />);
    const id = listMachines(mockWorld.db)[0]!.id;
    await fireEvent.press(screen.getByTestId(`machine-m:${id}`));
    expect(screen.getByTestId("machine-uses")).toHaveTextContent("Zmień ćwiczenia (2)");
    await fireEvent.press(screen.getByTestId("machine-uses"));
    expect(screen.queryByTestId("machine-use-squat")).toBeNull();
    await fireEvent.press(screen.getByTestId("machine-use-curl"));
    await fireEvent.press(screen.getByTestId("machine-use-cross"));
    await fireEvent.press(screen.getByTestId("machine-uses-save"));
    expect(listMachines(mockWorld.db)[0]!.exerciseIds).toEqual(["face", "curl"]);
    await fireEvent.press(screen.getByTestId("machine-uses"));
    await fireEvent.press(screen.getByTestId("machine-use-curl"));
    await fireEvent.press(screen.getByTestId("machine-use-cross"));
    await fireEvent.press(screen.getByTestId("machine-uses-save"));
    expect(listMachines(mockWorld.db)[0]!.exerciseIds).toEqual([]);
  });

  it("a photo: the machine is sent first, then the photo with its small copy, which stays on the device", async () => {
    train();
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [{ uri: "file://m", width: 4000, height: 3000 }] } as never);
    mockApi.put.mockRejectedValueOnce(new Error("Nie udało się. Spróbuj ponownie.")).mockResolvedValue({ data: {} });
    await renderThemed(<MyMachinesScreen />);
    await fireEvent.press(screen.getByTestId(`machine-o:${gymId}|ex:curl`));
    await fireEvent.press(screen.getByTestId("machine-photo"));
    await fireEvent.press(screen.getByTestId("machine-photo-library"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Nie udało się. Spróbuj ponownie.");
    await fireEvent.press(screen.getByTestId("machine-photo-library"));
    const row = listMachines(mockWorld.db)[0]!;
    await waitFor(() => expect(listMachines(mockWorld.db)[0]!.thumb).toBe("/9j/thumb"));
    expect(listMachines(mockWorld.db)).toHaveLength(1);
    expect(row).toMatchObject({ name: "Uginanie nóg siedząc", ordinary: true, station: "ex:curl" });
    expect(mockApi.put).toHaveBeenLastCalledWith(`/api/gym-machines/${row.id}/photo`, { image: "/9j/image", thumb: "/9j/thumb" });
    expect(mockSyncNow.mock.invocationCallOrder[1]!).toBeLessThan(mockApi.put.mock.invocationCallOrder[1]!);
    expect(mockCrop).toHaveBeenCalledWith({ originX: 500, originY: 0, width: 3000, height: 3000 });
  });

  it("deleting a machine asks first; its workouts go to the ordinary one", async () => {
    const m = createMachine(mockWorld.ctx, { gymId, name: "Brama szeroka", station: "cable" });
    const item = addItem(mockWorld.ctx, createWorkout(mockWorld.ctx, { gymId }).id, "face", { gymMachineId: m.id, usualRatio: false });
    await renderThemed(<MyMachinesScreen />);
    await fireEvent.press(screen.getByTestId(`machine-m:${m.id}`));
    await fireEvent.press(screen.getByTestId("machine-delete"));
    expect(within(screen.getByTestId("machine-modal")).getByText(/połączą się ze zwykłą/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("machine-delete-yes"));
    await act(async () => {});
    expect(listMachines(mockWorld.db)).toEqual([]);
    expect(requireItem(mockWorld.db, item.id).gymMachineId).toBeNull();
  });

  it("a machine without a photo can take the name and photo of a ready one (ADR 167)", async () => {
    train();
    mockApi.get.mockImplementation(async (url: string) =>
      url.startsWith("/api/gym-machines/shared") ? { data: [{ id: "00000000-0000-4000-8000-0000000000a1", gymId, name: "Brama przy oknie", station: "cable", exerciseIds: [], thumb: "/9j/small" }] } : { data: null },
    );
    await renderThemed(<MyMachinesScreen />);
    await fireEvent.press(screen.getByTestId(`machine-o:${gymId}|cable`));
    await fireEvent.press(await screen.findByTestId("machine-ready"));
    await fireEvent.press(screen.getByTestId("ready-00000000-0000-4000-8000-0000000000a1"));
    expect(listMachines(mockWorld.db)).toMatchObject([{ gymId, name: "Brama przy oknie", ordinary: true, station: "cable", sharedId: "00000000-0000-4000-8000-0000000000a1", thumb: "/9j/small" }]);
    expect(mockWorld.db.select().from(outbox).all().map((o) => o.payload).at(-1)).not.toHaveProperty("thumb");
  });
});
