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

/** Side of the square picture in lists; it is synced, so it stays small (ADR 165). */
const THUMB_SIDE = 160;
const MAX_THUMB_CHARS = 24_000;

/** Asks for a photo; null when the user backed out. */
async function pickAsset(from: "camera" | "library"): Promise<ImagePicker.ImagePickerAsset | null> {
  if (from === "camera" && !(await ImagePicker.requestCameraPermissionsAsync()).granted)
    throw new Error("GymGate nie ma dostępu do aparatu. Włączysz go w ustawieniach telefonu.");
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"] };
  const result = await (from === "camera" ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
  return result.canceled ? null : (result.assets[0] ?? null);
}

/** Saves it again as a JPEG in base64 that fits `maxChars`, which also drops its place and time. */
async function jpegOf(context: ReturnType<typeof ImageManipulator.manipulate>, maxChars: number): Promise<string> {
  const picture = await context.renderAsync();
  for (const compress of QUALITIES) {
    const { base64 } = await picture.saveAsync({ base64: true, compress, format: SaveFormat.JPEG });
    if (base64 && base64.length <= maxChars) return base64;
  }
  throw new Error("Nie udało się odczytać tego zdjęcia. Wybierz inne.");
}

function smaller({ uri, width, height }: ImagePicker.ImagePickerAsset) {
  const context = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > MAX_SIDE) context.resize(width >= height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  return context;
}

/** The chosen photo as a small JPEG in base64; null when the user backed out. */
export async function pickPhoto(from: "camera" | "library"): Promise<string | null> {
  const asset = await pickAsset(from);
  return asset && jpegOf(smaller(asset), MAX_CHARS);
}

/** The same with its middle as a tiny square for the lists (PWA `photoWithThumb`). */
export async function pickPhotoWithThumb(from: "camera" | "library"): Promise<{ image: string; thumb: string } | null> {
  const asset = await pickAsset(from);
  if (!asset) return null;
  const { uri, width, height } = asset;
  const side = Math.min(width, height);
  const middle = ImageManipulator.manipulate(uri)
    .crop({ originX: Math.floor((width - side) / 2), originY: Math.floor((height - side) / 2), width: side, height: side })
    .resize({ width: THUMB_SIDE });
  return { image: await jpegOf(smaller(asset), MAX_CHARS), thumb: await jpegOf(middle, MAX_THUMB_CHARS) };
}
