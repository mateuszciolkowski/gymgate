import { useMemo } from "react";
import { WEB_URL } from "@/api/config";
import type { CoachTip, CoachTips } from "@/domain/coachTip";
import type { PersonSettings, SettingsChange } from "@/domain/personSettings";
import type { Exercise, Workout, WorkoutPlan } from "@/domain/types";
import { useSession } from "@/providers";

/** The coach's side of ADR 074 (PWA coachApi); contract: backend/src/modules/coach/API.md. Online only. */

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

export interface ClientList {
  clients: CoachClient[];
  invites: { id: string; expiresAt: string }[];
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

const URL = "/api/coach";

/** The app has no web address of its own: the link opens the consent question in the PWA. */
export const inviteLink = (code: string): string => `${WEB_URL}/#trener=${code}`;

export function useCoachApi() {
  const { api } = useSession().session;
  return useMemo(() => {
    const data = async <T>(request: Promise<unknown>) => ((await request) as { data: T }).data;
    return {
      createInvite: () => data<{ id: string; code: string; expiresAt: string }>(api.post(`${URL}/invites`, {})),
      endLink: (linkId: string) => api.delete(`${URL}/links/${linkId}`),
      clients: () => data<ClientList>(api.get(`${URL}/clients`)),
      clientPlans: (clientId: string) => data<ClientPlans>(api.get(`${URL}/clients/${clientId}/plans`)),
      /** Completed workouts, newest first; without notes, gyms and machines, which `Workout` has as optional. */
      clientWorkouts: async (clientId: string) => (await data<{ workouts: Workout[] }>(api.get(`${URL}/clients/${clientId}/workouts`))).workouts,
      publish: (clientId: string, body: PublishBody) =>
        data<{ planKey: string; version: number | null; noticeId: string }>(api.post(`${URL}/clients/${clientId}/plans/publish`, body)),
      setActivePlan: (clientId: string, planKey: string) => api.post(`${URL}/clients/${clientId}/active-plan`, { planKey }),
      deletePlan: (clientId: string, planKey: string) => api.delete(`${URL}/clients/${clientId}/plans/${planKey}`),
      settings: (clientId: string) => data<PersonSettings>(api.get(`${URL}/clients/${clientId}/settings`)),
      saveSettings: (clientId: string, change: SettingsChange) => data<PersonSettings>(api.patch(`${URL}/clients/${clientId}/settings`, change)),
      tips: (clientId: string) => data<CoachTips>(api.get(`${URL}/clients/${clientId}/tips`)),
      /** An empty message takes the waiting one back. */
      saveTip: (clientId: string, exerciseId: string, tip: Omit<CoachTip, "at">) => data<CoachTips>(api.put(`${URL}/clients/${clientId}/tips/${exerciseId}`, tip)),
    };
  }, [api]);
}

export type CoachApi = ReturnType<typeof useCoachApi>;
