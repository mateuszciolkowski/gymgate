import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import * as ImagePicker from "expo-image-picker";
import { NetworkError } from "@/api";
import { renderThemed } from "@/ui/testUtils";
import type { WorkoutItem } from "@/domain/types";
import { WorkoutItemHeader } from "./WorkoutItemHeader";

const mockApi = { get: jest.fn(), put: jest.fn(), delete: jest.fn() };
jest.mock("@/providers", () => ({ useSession: () => ({ session: { api: mockApi } }) }));
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn(), launchCameraAsync: jest.fn(), requestCameraPermissionsAsync: jest.fn() }));
const mockResize = jest.fn();
jest.mock("expo-image-manipulator", () => ({
  SaveFormat: { JPEG: "jpeg" },
  ImageManipulator: { manipulate: () => ({ resize: mockResize, renderAsync: async () => ({ saveAsync: async () => ({ base64: "/9j/small" }) }) }) },
}));

const URL = "/api/gym-photos/e1/g1";
const item = { id: "i1", exerciseId: "e1", exercise: { id: "e1", name: "Wyciskanie", muscleGroups: [], photos: [{ id: "p1", photoStage: "START", photoUrl: "a.jpeg" }] }, sets: [] } as unknown as WorkoutItem;
const renderMenu = async (gymId?: string) => {
  await renderThemed(<WorkoutItemHeader item={item} gymId={gymId} number={1} isExpanded canEdit canSwap={false} onOpenSwap={() => {}} onDelete={() => {}} />);
  await fireEvent.press(screen.getByTestId("item-more-1"));
};
const openOwn = async () => {
  await renderMenu("g1");
  await fireEvent.press(screen.getByTestId("item-machine-photo-1"));
  // The window opens once the menu is closed.
  await act(() => new Promise((done) => setTimeout(done, 450)));
};

describe("own photo of a machine (#502)", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockApi.get.mockResolvedValue({ data: null });
  });

  it("without a gym the menu has no own photo, and the photo window never has it (#656)", async () => {
    await renderMenu();
    expect(screen.queryByTestId("item-machine-photo-1")).toBeNull();
    await fireEvent.press(screen.getByTestId("item-photo"));
    expect(screen.queryByText("Moje zdjęcie")).toBeNull();
    expect(mockApi.get).not.toHaveBeenCalled();
  });

  it("adds a photo made small, then deletes it after a question", async () => {
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [{ uri: "file://m", width: 4000, height: 3000 }] } as never);
    mockApi.put.mockResolvedValue({ data: { image: "/9j/small" } });
    await openOwn();
    await fireEvent.press(await screen.findByText("Wybierz z galerii"));
    await screen.findByLabelText("Moje zdjęcie maszyny");
    expect(mockResize).toHaveBeenCalledWith({ width: 1280 });
    expect(mockApi.put).toHaveBeenCalledWith(URL, { image: "/9j/small" });
    await fireEvent.press(screen.getByText("Usuń"));
    expect(mockApi.delete).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText("Usuń zdjęcie"));
    await waitFor(() => expect(screen.queryByLabelText("Moje zdjęcie maszyny")).toBeNull());
    expect(mockApi.delete).toHaveBeenCalledWith(URL);
  });

  it("backing out of the picker or a refused camera saves nothing", async () => {
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: true, assets: null } as never);
    jest.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValue({ granted: false } as never);
    await openOwn();
    await fireEvent.press(await screen.findByText("Wybierz z galerii"));
    await waitFor(() => expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalled());
    await fireEvent.press(await screen.findByText("Zrób zdjęcie"));
    expect(await screen.findByText(/nie ma dostępu do aparatu/)).toBeTruthy();
    expect(mockApi.put).not.toHaveBeenCalled();
  });

  it("without a network says so and tries again", async () => {
    mockApi.get.mockRejectedValueOnce(new NetworkError("down")).mockResolvedValue({ data: { image: "/9j/old" } });
    await openOwn();
    expect(await screen.findByText(/Brak połączenia z serwerem/)).toBeTruthy();
    await fireEvent.press(screen.getByText("Spróbuj ponownie"));
    expect(await screen.findByLabelText("Moje zdjęcie maszyny")).toBeTruthy();
  });
});
