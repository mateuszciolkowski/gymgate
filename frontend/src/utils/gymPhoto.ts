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

/** The chosen file as a small JPEG in base64. Drawing it again also drops the place and time saved in the file. */
export async function shrinkPhoto(file: Blob): Promise<string> {
  const unreadable = new Error("Nie udało się odczytać tego zdjęcia. Wybierz inne.");
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw unreadable;
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw unreadable;
  // A transparent PNG would turn black in a JPEG.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of QUALITIES) {
    const image = canvas.toDataURL("image/jpeg", quality).split(",")[1] ?? "";
    if (image && image.length <= MAX_CHARS) return image;
  }
  throw unreadable;
}
