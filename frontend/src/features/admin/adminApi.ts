import { API_BASE } from "@/config/api";
import type { Workout } from "@/types";
import type { ClientPlans, PersonApi } from "@/features/coach/coachApi";
import { apiRequest } from "@/utils/account";

/** Admin panel (ADR 107, 108, 110); contract: backend/src/modules/admin/API.md. Online only. */

export interface AdminUser {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  isAdmin: boolean;
  lastWorkoutAt: string | null;
  workoutCount: number;
  activePlanName: string | null;
  /** Blocked and waiting to be deleted since then; null = a normal account. */
  deletionRequestedAt: string | null;
}

export interface Confirmation {
  email: string;
  password: string;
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
  view: (id: string) => apiRequest(`${URL}/users/${id}/view`, "POST"),
  rename: (id: string, body: { firstName: string; lastName: string; password: string }) => apiRequest(`${URL}/users/${id}/account`, "PATCH", body),
  emailLink: (id: string, body: { newEmail: string; password: string }) => apiRequest(`${URL}/users/${id}/email`, "POST", body),
  passwordLink: (id: string) => apiRequest(`${URL}/users/${id}/password-link`, "POST"),
  logout: (id: string) => apiRequest(`${URL}/users/${id}/logout`, "POST"),
  block: (id: string, body: Confirmation) => apiRequest(`${URL}/users/${id}/deletion`, "POST", body),
  restore: (id: string) => apiRequest(`${URL}/users/${id}/deletion`, "DELETE"),
  erase: (id: string, body: Confirmation) => apiRequest(`${URL}/users/${id}`, "DELETE", body),
  log: async () => (await apiRequest<{ entries: AdminLogEntry[] }>(`${URL}/log`, "GET")).entries,
};
