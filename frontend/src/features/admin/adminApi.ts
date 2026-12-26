import { API_BASE } from "@/config/api";
import type { Workout } from "@/types";
import type { ClientPlans, PersonApi } from "@/features/coach/coachApi";
import { apiRequest } from "@/utils/account";

/** Admin panel (ADR 107, 108); contract: backend/src/modules/admin/API.md. Online only. */

export interface AdminUser {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  isAdmin: boolean;
  lastWorkoutAt: string | null;
  workoutCount: number;
  activePlanName: string | null;
}

type AdminPerson = ClientPlans & { user: AdminUser; workouts: Workout[] };

export interface AdminLogEntry {
  id: string;
  action: string;
  /** null = the entry is not about a plan. */
  planName: string | null;
  createdAt: string;
  /** null = the account is gone. */
  adminName: string | null;
  subjectName: string | null;
}

const URL = `${API_BASE}/api/admin`;

/** Every visit leaves an entry in the log. */
const person = (userId: string) => apiRequest<AdminPerson>(`${URL}/users/${userId}`, "GET");

export const personApi: PersonApi = {
  clientPlans: person,
  clientWorkouts: async (userId) => (await person(userId)).workouts,
  publish: (userId, body) => apiRequest(`${URL}/users/${userId}/plans/publish`, "POST", body),
  setActivePlan: (userId, planKey) => apiRequest(`${URL}/users/${userId}/active-plan`, "POST", { planKey }),
  deletePlan: (userId, planKey) => apiRequest(`${URL}/users/${userId}/plans/${planKey}`, "DELETE"),
};

export const adminApi = {
  users: (q: string) => apiRequest<{ users: AdminUser[]; more: boolean }>(`${URL}/users?q=${encodeURIComponent(q)}`, "GET"),
  log: async () => (await apiRequest<{ entries: AdminLogEntry[] }>(`${URL}/log`, "GET")).entries,
};
