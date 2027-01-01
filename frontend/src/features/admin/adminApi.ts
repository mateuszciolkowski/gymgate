import { API_BASE } from "@/config/api";
import type { Exercise, Workout } from "@/types";
import type { ClientPlans, PersonApi } from "@/features/coach/coachApi";
import { apiRequest } from "@/utils/account";
import type { SettingChange } from "@/utils/personSettings";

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
  /** null = the entry is not about an exercise. */
  exerciseName?: string | null;
  /** null = the entry is not about a machine. */
  machineName?: string | null;
  /** What was changed in a person's settings (ADR 174); null = the entry is not about them. */
  settings?: SettingChange[] | null;
  createdAt: string;
  /** null = the account is gone. */
  adminName: string | null;
  subjectName: string | null;
}

/** One thing a person did in a client (ADR 140). */
export interface Activity {
  id: string;
  action: string;
  client: "PWA" | "APP";
  details: { name?: string; weight?: number; repetitions?: number; durationSeconds?: number } | null;
  at: string;
  userId: string;
  userName: string;
}

export interface ActivityFilter {
  q?: string;
  kind?: "visit" | "workout" | "plan" | "exercise" | "gym" | "account" | "other";
  client?: Activity["client"];
  /** ISO time. */
  from?: string;
  /** The last entry already shown. */
  after?: string;
}

export type PhotoStage = "START" | "END";

export interface AdminExercise extends Exercise {
  /** null = a shared exercise. */
  author: { userId: string; name: string } | null;
  workoutCount: number;
  /** Plans it is in; absent from an older server. */
  planCount?: number;
}

interface MachineBase {
  id: string;
  name: string;
  brand: string | null;
  station: string | null;
  thumb: string | null;
  gym: { id: string; name: string; street: string | null; city: string | null };
}
/** On the list for everybody (ADR 167); `users`: how many people have it. */
export type SharedMachine = MachineBase & { users: number };
/** Added by somebody, not shared yet; without telling whose it is. */
export type OfferedMachine = MachineBase & { itemCount: number };

export type ReportStatus = "OPEN" | "DONE" | "REJECTED";

/** What a person wrote in "Zgłoś uwagę" (ADR 176), without telling who. */
export interface FeedbackReport {
  number: number;
  type: "BUG" | "IDEA" | "OTHER";
  message: string;
  client: "pwa" | "app" | null;
  appVersion: string | null;
  status: ReportStatus;
  createdAt: string;
  url: string;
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
  settings: (userId) => apiRequest(`${URL}/users/${userId}/settings`, "GET"),
  saveSettings: (userId, change) => apiRequest(`${URL}/users/${userId}/settings`, "PATCH", change),
};

export const adminApi = {
  user: async (id: string) => (await person(id)).user,
  users: (q: string) => apiRequest<{ users: AdminUser[]; more: boolean }>(`${URL}/users?q=${encodeURIComponent(q)}`, "GET"),
  view: (id: string) => apiRequest(`${URL}/users/${id}/view`, "POST"),
  rename: (id: string, body: { firstName: string; lastName: string; password: string }) => apiRequest(`${URL}/users/${id}/account`, "PATCH", body),
  emailLink: (id: string, body: { newEmail: string; password: string }) => apiRequest(`${URL}/users/${id}/email`, "POST", body),
  passwordLink: (id: string) => apiRequest(`${URL}/users/${id}/password-link`, "POST"),
  logout: (id: string) => apiRequest(`${URL}/users/${id}/logout`, "POST"),
  block: (id: string, body: Confirmation) => apiRequest(`${URL}/users/${id}/deletion`, "POST", body),
  restore: (id: string) => apiRequest(`${URL}/users/${id}/deletion`, "DELETE"),
  erase: (id: string, body: Confirmation) => apiRequest(`${URL}/users/${id}`, "DELETE", body),
  exercises: async () => (await apiRequest<{ exercises: AdminExercise[] }>(`${URL}/exercises`, "GET")).exercises,
  updateExercise: (id: string, body: object) => apiRequest<AdminExercise>(`${URL}/exercises/${id}`, "PATCH", body),
  shareExercise: (id: string) => apiRequest<AdminExercise>(`${URL}/exercises/${id}/share`, "POST"),
  /** Answers the exercise that stays. */
  mergeExercise: (id: string, intoId: string) => apiRequest<AdminExercise>(`${URL}/exercises/${id}/merge`, "POST", { intoId }),
  savePhoto: (id: string, stage: PhotoStage, image: string) => apiRequest<AdminExercise>(`${URL}/exercises/${id}/photos/${stage}`, "PUT", { image }),
  deletePhoto: (id: string, stage: PhotoStage) => apiRequest<AdminExercise>(`${URL}/exercises/${id}/photos/${stage}`, "DELETE"),
  machines: () => apiRequest<{ shared: SharedMachine[]; offered: OfferedMachine[] }>(`${URL}/machines`, "GET"),
  machinePhoto: async (id: string, shared: boolean) => (await apiRequest<{ image: string | null }>(`${URL}/${shared ? "shared-machines" : "machines"}/${id}/photo`, "GET")).image,
  shareMachine: (id: string, data: { name: string; brand: string }) => apiRequest<SharedMachine>(`${URL}/machines/${id}/share`, "POST", data),
  changeMachine: (id: string, data: { name: string; brand: string }) => apiRequest<SharedMachine>(`${URL}/shared-machines/${id}`, "PATCH", data),
  saveMachinePhoto: (id: string, photo: { image: string; thumb: string }) => apiRequest<SharedMachine>(`${URL}/shared-machines/${id}/photo`, "PUT", photo),
  removeMachine: (id: string) => apiRequest(`${URL}/shared-machines/${id}`, "DELETE"),
  activity: (filter: ActivityFilter) => apiRequest<{ entries: Activity[]; next: string | null }>(`${URL}/activity?${new URLSearchParams({ ...filter })}`, "GET"),
  reports: (state: "open" | "closed", page: number) => apiRequest<{ reports: FeedbackReport[]; next: number | null }>(`${URL}/feedback?state=${state}&page=${page}`, "GET"),
  changeReport: (number: number, change: { status: ReportStatus } | { message: string }) => apiRequest<FeedbackReport>(`${URL}/feedback/${number}`, "PATCH", change),
  log: async () => (await apiRequest<{ entries: AdminLogEntry[] }>(`${URL}/log`, "GET")).entries,
};
