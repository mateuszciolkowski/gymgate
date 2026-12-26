import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useMemo } from "react";
import { isTransient } from "@/api";
import { useSession } from "@/providers";

/** The user's own photo of an exercise's machine in one gym (#502, ADR 105; PWA utils/gymPhoto.ts). Contract: backend/src/modules/gym-photo/API.md. Online only. */

/** Longest side of the sent photo, and the JPEG qualities tried until it fits the server's limit. */
const MAX_SIDE = 1280;
const QUALITIES = [0.8, 0.6, 0.4];
const MAX_CHARS = 500_000;

export const photoSrc = (image: string) => `data:image/jpeg;base64,${image}`;

export const messageOf = (error: unknown) =>
  isTransient(error) ? "Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie." : error instanceof Error ? error.message : "Nie udało się. Spróbuj ponownie.";

export function useGymPhotoApi(exerciseId: string, gymId: string) {
  const { api } = useSession().session;
  return useMemo(() => {
    const url = `/api/gym-photos/${exerciseId}/${gymId}`;
    return {
      load: async () => (await api.get<{ data: { image: string } | null }>(url)).data?.image ?? null,
      save: async (image: string) => (await api.put<{ data: { image: string } }>(url, { image })).data.image,
      remove: () => api.delete(url),
    };
  }, [api, exerciseId, gymId]);
}

/** Asks for a photo and returns it as a small JPEG in base64; null when the user backed out. Saving it again also drops its place and time. */
export async function pickPhoto(from: "camera" | "library"): Promise<string | null> {
  if (from === "camera" && !(await ImagePicker.requestCameraPermissionsAsync()).granted)
    throw new Error("GymGate nie ma dostępu do aparatu. Włączysz go w ustawieniach telefonu.");
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"] };
  const result = await (from === "camera" ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;

  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > MAX_SIDE) context.resize(asset.width >= asset.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  const picture = await context.renderAsync();
  for (const compress of QUALITIES) {
    const { base64 } = await picture.saveAsync({ base64: true, compress, format: SaveFormat.JPEG });
    if (base64 && base64.length <= MAX_CHARS) return base64;
  }
  throw new Error("Nie udało się odczytać tego zdjęcia. Wybierz inne.");
}
