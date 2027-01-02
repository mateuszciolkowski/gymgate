import { useSyncExternalStore } from "react";
import { API_BASE } from "@/config/api";
import type { Exercise, Workout, WorkoutPlan } from "@/types";
import { apiRequest } from "@/utils/account";
import type { CoachTip, CoachTips } from "@/utils/coachTip";
import { IS_COACH_KEY } from "@/utils/auth";
import type { PersonSettings, SettingsChange, SettingsNotice } from "@/utils/personSettings";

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
  changes: { days: DayChange[]; daysReordered: boolean; startsVersion: boolean; planRenamedFrom?: string };
  activePlanName: string | null;
  createdAt: string;
}

export interface CoachMe {
  /** `weightAndGym`: the consent to weight and gym (ADR 175); absent on an older server. */
  coach: { linkId: string; name: string; weightAndGym?: boolean } | null;
  isCoach: boolean;
  /** Unread, newest first. */
  notices: CoachNotice[];
  /** Changed settings (ADR 174); absent on an older server. */
  settingsNotices?: SettingsNotice[];
}

export interface CoachClient {
  linkId: string;
  userId: string;
  firstName: string;
  lastName: string;
  lastWorkoutAt: string | null;
  /** Dates of the completed workouts of the last 8 days. */
  recentWorkouts: string[];
  activePlanName: string | null;
}

export interface ClientPlans {
  plans: WorkoutPlan[];
  activePlanKey: string | null;
  /** The trainee's own exercises; the shared ones are the same for everybody. */
  exercises: Exercise[];
  /** Plan key to the time the trainee changed it after the coach's last send. */
  changedByClient: Record<string, string>;
}

export interface PublishBody {
  /** null = a new plan. */
  planKey: string | null;
  name: string;
  days: {
    id: string | null;
    dayName: string | null;
    shortName: string | null;
    dayOptional: boolean;
    exerciseIds: string[];
    alternatives: Record<string, string[]>;
    supersetGroups: Record<string, string>;
  }[];
  /** The plan's days as loaded: a difference is a 409. */
  base: { id: string; updatedAt: string }[];
  activate: boolean;
}

// Whether "Podopieczni" shows in the menu: the last answer of the server, kept on the device so the menu does not grow
// under the finger after every start (#504). Logout removes it (AuthContext).
const listeners = new Set<() => void>();
function setIsCoach(value: boolean) {
  if (value) localStorage.setItem(IS_COACH_KEY, "1");
  else localStorage.removeItem(IS_COACH_KEY);
  listeners.forEach((l) => l());
}
export const useIsCoach = (): boolean =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => localStorage.getItem(IS_COACH_KEY) === "1",
  );

const URL = `${API_BASE}/api/coach`;

export const coachApi = {
  me: async () => {
    const me = await apiRequest<CoachMe>(`${URL}/me`, "GET");
    setIsCoach(me.isCoach);
    return me;
  },
  preview: (code: string) => apiRequest<{ coachName: string }>(`${URL}/invites/preview`, "POST", { code }),
  share: (linkId: string, weightAndGym: boolean) => apiRequest<unknown>(`${URL}/links/${linkId}`, "PATCH", { weightAndGym }),
  accept: (code: string) => apiRequest<{ coachName: string }>(`${URL}/invites/accept`, "POST", { code, weightAndGym: true }),
  endLink: (linkId: string) => apiRequest(`${URL}/links/${linkId}`, "DELETE"),
  markSeen: (ids: string[]) => apiRequest(`${URL}/notices/seen`, "POST", { ids }),
  createInvite: () => apiRequest<{ id: string; code: string; expiresAt: string }>(`${URL}/invites`, "POST"),
  clients: () => apiRequest<{ clients: CoachClient[]; invites: { id: string; expiresAt: string }[] }>(`${URL}/clients`, "GET"),
  clientPlans: (clientId: string) => apiRequest<ClientPlans>(`${URL}/clients/${clientId}/plans`, "GET"),
  /** Completed workouts, newest first. The server leaves out notes, gyms and machines, which `Workout` has as optional. */
  clientWorkouts: async (clientId: string) => (await apiRequest<{ workouts: Workout[] }>(`${URL}/clients/${clientId}/workouts`, "GET")).workouts,
  publish: (clientId: string, body: PublishBody) =>
    apiRequest<{ planKey: string; version: number | null; noticeId: string }>(`${URL}/clients/${clientId}/plans/publish`, "POST", body),
  setActivePlan: (clientId: string, planKey: string) => apiRequest(`${URL}/clients/${clientId}/active-plan`, "POST", { planKey }),
  deletePlan: (clientId: string, planKey: string) => apiRequest(`${URL}/clients/${clientId}/plans/${planKey}`, "DELETE"),
  settings: (clientId: string) => apiRequest<PersonSettings>(`${URL}/clients/${clientId}/settings`, "GET"),
  saveSettings: (clientId: string, change: SettingsChange) => apiRequest<PersonSettings>(`${URL}/clients/${clientId}/settings`, "PATCH", change),
  tips: (clientId: string) => apiRequest<CoachTips>(`${URL}/clients/${clientId}/tips`, "GET"),
  /** An empty message takes the waiting one back. */
  saveTip: (clientId: string, exerciseId: string, tip: Omit<CoachTip, "at">) => apiRequest<CoachTips>(`${URL}/clients/${clientId}/tips/${exerciseId}`, "PUT", tip),
};

/** Where a person's plans, workouts and settings come from and go to: a coach's addresses, or the admin's (ADR 108). */
export type PersonApi = Pick<typeof coachApi, "clientPlans" | "clientWorkouts" | "publish" | "setActivePlan" | "deletePlan" | "settings" | "saveSettings"> &
  /** A coach only. */
  Partial<Pick<typeof coachApi, "tips" | "saveTip">>;
