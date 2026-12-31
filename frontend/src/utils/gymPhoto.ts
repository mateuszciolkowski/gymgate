import { API_BASE } from "@/config/api";
import { apiRequest } from "@/utils/account";

/** The user's own photo of an exercise's machine in one gym (#502, ADR 105). Contract: backend/src/modules/gym-photo/API.md. Online only. */

interface GymPhoto {
  image: string;
  updatedAt: string;
}

/** Longest side of the sent photo, and the JPEG qualities tried until it fits the server's limit. */
const MAX_SIDE = 1280;
const QUALITIES = [0.8, 0.6, 0.4];
const MAX_CHARS = 500_000;

const url = (exerciseId: string, gymId: string) => `${API_BASE}/api/gym-photos/${exerciseId}/${gymId}`;

/** What an <img> shows. */
export const photoSrc = (image: string) => `data:image/jpeg;base64,${image}`;

export const loadGymPhoto = async (exerciseId: string, gymId: string) => (await apiRequest<GymPhoto | null>(url(exerciseId, gymId), "GET"))?.image ?? null;
export const saveGymPhoto = async (exerciseId: string, gymId: string, image: string) => (await apiRequest<GymPhoto>(url(exerciseId, gymId), "PUT", { image })).image;
export const deleteGymPhoto = (exerciseId: string, gymId: string) => apiRequest(url(exerciseId, gymId), "DELETE");

/** Side of the square picture in lists; it is synced, so it stays small. */
const THUMB_SIDE = 160;
const MAX_THUMB_CHARS = 24_000;

function jpegOf(draw: (context: CanvasRenderingContext2D) => void, width: number, height: number, maxChars: number): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return null;
  // A transparent PNG would turn black in a JPEG.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  draw(context);
  for (const quality of QUALITIES) {
    const image = canvas.toDataURL("image/jpeg", quality).split(",")[1] ?? "";
    if (image && image.length <= maxChars) return image;
  }
  return null;
}

/** The chosen file as a small JPEG in base64, and its middle as a tiny one. Drawing it again also drops the place and time saved in the file. */
export async function photoWithThumb(file: Blob): Promise<{ image: string; thumb: string }> {
  const unreadable = new Error("Nie udało się odczytać tego zdjęcia. Wybierz inne.");
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw unreadable;
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const [width, height] = [Math.round(bitmap.width * scale), Math.round(bitmap.height * scale)];
  const side = Math.min(bitmap.width, bitmap.height);
  const image = jpegOf((c) => c.drawImage(bitmap, 0, 0, width, height), width, height, MAX_CHARS);
  const thumb = jpegOf(
    (c) => c.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, THUMB_SIDE, THUMB_SIDE),
    THUMB_SIDE,
    THUMB_SIDE,
    MAX_THUMB_CHARS,
  );
  bitmap.close();
  if (!image || !thumb) throw unreadable;
  return { image, thumb };
}

export const shrinkPhoto = async (file: Blob): Promise<string> => (await photoWithThumb(file)).image;
