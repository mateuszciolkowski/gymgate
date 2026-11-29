import { API_BASE } from "./config";

/** Absolute URL of a file served under the backend's /uploads (photos, videos); absolute URLs pass through. */
export const resolveUploadUrl = (path: string): string =>
  /^https?:\/\//.test(path) ? path : `${API_BASE}/uploads/${path.replace(/^\/?uploads\//, "")}`;
