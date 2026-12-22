import { API_BASE } from "@/config/api";
import { apiRequest } from "@/utils/account";

/** Coach and trainee (ADR 074); contract: backend/src/modules/coach/API.md. Online only. */

export interface DayChange {
  name: string;
  kind: "added" | "removed" | "changed";
  renamedFrom: string | null;
  added: string[];
  removed: string[];
  reordered: boolean;
  alternativesChanged: boolean;
  supersetsChanged: boolean;
  optional: boolean | null;
}

export interface CoachNotice {
  id: string;
  coachName: string;
  planKey: string;
  planName: string;
  kind: "CREATED" | "UPDATED" | "DELETED" | "ACTIVATED";
  version: number | null;
  changes: { days: DayChange[]; daysReordered: boolean; startsVersion: boolean };
  activePlanName: string | null;
  createdAt: string;
}

export interface CoachMe {
  coach: { linkId: string; name: string } | null;
  isCoach: boolean;
  /** Unread, newest first. */
  notices: CoachNotice[];
}

const URL = `${API_BASE}/api/coach`;

export const coachApi = {
  me: () => apiRequest<CoachMe>(`${URL}/me`, "GET"),
  preview: (code: string) => apiRequest<{ coachName: string }>(`${URL}/invites/preview`, "POST", { code }),
  accept: (code: string) => apiRequest<{ coachName: string }>(`${URL}/invites/accept`, "POST", { code }),
  endLink: (linkId: string) => apiRequest(`${URL}/links/${linkId}`, "DELETE"),
  markSeen: (ids: string[]) => apiRequest(`${URL}/notices/seen`, "POST", { ids }),
};
