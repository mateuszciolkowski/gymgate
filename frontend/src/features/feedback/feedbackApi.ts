import { API_BASE } from "@/config/api";
import { apiRequest } from "@/utils/account";

export type FeedbackType = "BUG" | "IDEA" | "OTHER";

export const FEEDBACK_TYPES: Array<{ value: FeedbackType; label: string }> = [
  { value: "BUG", label: "Błąd" },
  { value: "IDEA", label: "Pomysł" },
  { value: "OTHER", label: "Inne" },
];

export const MAX_FEEDBACK_LENGTH = 2000;
// Matches the drawer footer; the PWA has no build-time version.
const PWA_VERSION = "1.0.0";

/** POST /api/feedback (backend/src/modules/feedback/API.md); throws an Error with a message ready to show. */
export function sendFeedback(type: FeedbackType, message: string, screen: string): Promise<null> {
  return apiRequest(`${API_BASE}/api/feedback`, "POST", {
    type,
    message,
    context: { client: "pwa", appVersion: PWA_VERSION, platform: navigator.userAgent.slice(0, 200), screen },
  });
}
