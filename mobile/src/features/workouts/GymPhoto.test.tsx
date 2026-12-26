import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import * as ImagePicker from "expo-image-picker";
import { NetworkError } from "@/api";
import { renderThemed } from "@/ui/testUtils";
import { ExercisePhotoButton } from "./ExercisePhotoButton";

const mockApi = { get: jest.fn(), put: jest.fn(), delete: jest.fn() };
jest.mock("@/providers", () => ({ useSession: () => ({ session: { api: mockApi } }) }));
jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn(), launchCameraAsync: jest.fn(), requestCameraPermissionsAsync: jest.fn() }));
const mockResize = jest.fn();
jest.mock("expo-image-manipulator", () => ({
  SaveFormat: { JPEG: "jpeg" },
  ImageManipulator: { manipulate: () => ({ resize: mockResize, renderAsync: async () => ({ saveAsync: async () => ({ base64: "/9j/small" }) }) }) },
}));

const photos = [{ id: "p1", photoStage: "START", photoUrl: "a.jpeg" }] as never;
const URL = "/api/gym-photos/e1/g1";
const openOwn = async () => {
  await renderThemed(<ExercisePhotoButton photos={photos} exerciseName="Wyciskanie" own={{ exerciseId: "e1", gymId: "g1" }} />);
  await fireEvent.press(screen.getByTestId("item-photo"));
  await fireEvent.press(screen.getByTestId("photo-tabs-own"));
};

describe("own photo of a machine (#502)", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockApi.get.mockResolvedValue({ data: null });
  });

  it("outside a workout with a gym there is no tab", async () => {
    await renderThemed(<ExercisePhotoButton photos={photos} exerciseName="Wyciskanie" />);
    await fireEvent.press(screen.getByTestId("item-photo"));
    expect(screen.queryByTestId("photo-tabs-own")).toBeNull();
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
