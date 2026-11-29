import { API_BASE } from "@/config/api";

/** Absolute URL of a file served under the backend's /uploads (photos, videos); absolute URLs pass through. */
export function resolveUploadUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${API_BASE}/uploads/${path.replace(/^\/?uploads\//, "")}`;
}
