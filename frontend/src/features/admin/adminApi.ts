import { API_BASE } from "@/config/api";
import type { Workout, WorkoutPlan } from "@/types";
import { apiRequest } from "@/utils/account";

/** Admin panel (ADR 107); contract: backend/src/modules/admin/API.md. Online only, read only. */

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

export interface AdminPerson {
  user: AdminUser;
  plans: WorkoutPlan[];
  activePlanKey: string | null;
  workouts: Workout[];
}

export interface AdminLogEntry {
  id: string;
  action: string;
  createdAt: string;
  /** null = the account is gone. */
  adminName: string | null;
  subjectName: string | null;
}

const URL = `${API_BASE}/api/admin`;

export const adminApi = {
  users: (q: string) => apiRequest<{ users: AdminUser[]; more: boolean }>(`${URL}/users?q=${encodeURIComponent(q)}`, "GET"),
  /** Every call leaves an entry in the log. */
  person: (userId: string) => apiRequest<AdminPerson>(`${URL}/users/${userId}`, "GET"),
  log: async () => (await apiRequest<{ entries: AdminLogEntry[] }>(`${URL}/log`, "GET")).entries,
};
