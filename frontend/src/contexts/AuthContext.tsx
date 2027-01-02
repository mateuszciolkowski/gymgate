import { leaveView, viewedUserId } from "@/utils/viewAs";
import { adminDrafts, keepDraftsOf } from "@/utils/coachDrafts";
import { clearStartPlan } from "@/utils/workoutPlanSnapshot";
import { createContext, useContext, useState, useEffect } from "react";
import type { ReactNode } from "react";
import { API_BASE } from "@/config/api";
import { localStore } from "@/utils/localStore";
import { syncManager } from "@/utils/syncManager";
import { FETCH_TIMEOUT_MS, IS_COACH_KEY, isSessionRejected } from "@/utils/auth";
import { adoptAccountHints, adoptAccountTraining, trainingSent, waitingTraining, clearDeviceGoals, deviceGoals, hintsSent, setHintListener, waitingHints } from "@/utils/progressionStore";
import type { HintChange } from "@/utils/hintSettings";
import type { CoachTips } from "@/utils/coachTip";
import type { TrainingChange } from "@/utils/trainingSettings";
import { refreshUnits } from "@/utils/weightUnitStore";
import type { GoalPeriod } from "@/utils/weeklyStreak";
import { applyBodyWeight, parseBodyWeights, type BodyWeight } from "@/utils/bodyWeight";
import { serverErrorText } from "@/utils/serverMessages";
import { flushQueuedFeedback, queuedFeedbackCount } from "@/features/feedback/feedbackApi";
import {
  accountRequest,
  changePassword as requestPasswordChange,
  renewSession,
} from "@/utils/account";

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  isAdmin: boolean;
  /** Gym a new workout gets by itself (#249). */
  defaultGymId?: string | null;
  /** Weekly goals over time (ADR 022); null = never set, absent on an older server. */
  weeklyGoals?: GoalPeriod[] | null;
  /** Body weight log (ADR 038); null = none, absent on an older server. */
  bodyWeights?: BodyWeight[] | null;
  /** The active plan's key (ADR 067, `planKey`): its days show on Start; null = none, absent on an older server. */
  activePlanKey?: string | null;
  /** How this person measures an exercise (ADR 128): true = time, false = repetitions; absent on an older server. */
  timedExercises?: Record<string, boolean> | null;
  /** Settings of the weight hints (ADR 149), only what was changed; null = none, absent on an older server. */
  hintSettings?: HintChange | null;
  /** Undefined from a server older than ADR 173. */
  trainingSettings?: TrainingChange | null;
  /** What the coach asks for, per exercise (ADR 177); absent on an older server. */
  coachTips?: CoachTips | null;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (data: {
    email: string;
    password: string;
    firstName: string;
    termsVersion?: string;
  }) => Promise<void>;
  /**
   * `skipUnsyncedPrompt`: log out without asking about unsynced changes (account deleted).
   * `confirmUnsynced`: asks before unsynced changes are wiped (useLogout's dialog); without it such a logout is refused.
   */
  logout: (options?: { skipUnsyncedPrompt?: boolean; confirmUnsynced?: (pending: number) => Promise<boolean> }) => Promise<void>;
  /** Re-reads the user from the server (after a profile or e-mail change). */
  refreshUser: () => Promise<void>;
  /**
   * Sets one day of the body weight log (kg null removes it, ADR 038). Optimistic: the user changes at once and the
   * day is put back when the request fails; the error is rethrown for the caller's retry toast.
   */
  saveBodyWeight: (change: { date: string; kg: number | null }) => Promise<void>;
  /** Measures an exercise in time or in repetitions for this person (ADR 128). Optimistic like saveBodyWeight. */
  saveExerciseTimed: (exerciseId: string, timed: boolean) => Promise<void>;
  /** Sets the active plan (null clears it). Optimistic like saveBodyWeight: put back and rethrown when the request fails. */
  setActivePlanKey: (key: string | null) => Promise<void>;
  /** Changes the password; this session continues on the token the server returns. */
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  /** Deletes the account on the server, then wipes local data and logs out. */
  deleteAccount: (password: string) => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const API_URL = `${API_BASE}/api`;
const TOKEN_KEY = "gymgate_token";
const USER_KEY = "gymgate_user";
const AUTH_CHECK_TIMEOUT_MS = 6_000;

// Shared by login and register: a timeout (fetch can hang for minutes on a
// weak link) and a readable error when the answer is not our API's JSON
// (an HTML 502 from a gateway, a captive Wi-Fi portal).
async function postAuth(
  path: string,
  body: unknown,
  fallbackError: string,
): Promise<{ token: string; user: User }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new Error(
      "Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.",
    );
  } finally {
    window.clearTimeout(timer);
  }

  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.data?.token) {
    throw new Error(
      result
        ? serverErrorText(result, fallbackError)
        : "Serwer jest chwilowo niedostępny. Spróbuj ponownie za chwilę.",
    );
  }
  return result.data;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Load token and user on mount
  useEffect(() => {
    const loadAuth = async () => {
      const savedToken = localStorage.getItem(TOKEN_KEY);

      if (savedToken) {
        const cachedUserRaw = localStorage.getItem(USER_KEY);
        let cachedUser: User | null = null;
        if (cachedUserRaw) {
          try {
            cachedUser = JSON.parse(cachedUserRaw) as User;
          } catch {
            localStorage.removeItem(USER_KEY);
            localStorage.removeItem(IS_COACH_KEY);
          }
        }

        // Offline-first: with a cached user the app opens immediately from
        // IndexedDB; the token is verified in the background. Without this a
        // weak connection kept the splash screen up for as long as /auth/me hung.
        if (cachedUser) {
          setToken(savedToken);
          setUser(cachedUser);
          setIsLoading(false);
        }

        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), AUTH_CHECK_TIMEOUT_MS);
        try {
          const response = await fetch(`${API_URL}/auth/me`, {
            headers: {
              Authorization: `Bearer ${savedToken}`,
            },
            signal: controller.signal,
          });

          if (response.ok) {
            const result = await response.json();
            if (viewedUserId) {
              // The view starts with an empty storage (ADR 110): without this every setting of the person reads as off (#717).
              adoptAccountTraining(result.data.id, result.data.trainingSettings ?? null);
              refreshUnits();
              adoptAccountHints(result.data.id, result.data.hintSettings ?? null);
            }
            setToken(savedToken);
            setUser(result.data);
            localStorage.setItem(USER_KEY, JSON.stringify(result.data));
            // The goal kept in this browser before ADR 022 moves to an account that has none.
            const goals = result.data.weeklyGoals === null ? deviceGoals() : null;
            if (result.data.weeklyGoals) clearDeviceGoals();
            if (goals) {
              void accountRequest("/me", "PATCH", { weeklyGoals: goals })
                .then(refreshUser)
                .then(clearDeviceGoals)
                .catch(() => undefined); // next start tries again
            }
            // Keep an active user's session from expiring (throttled, never throws).
            void renewSession().then((renewed) => {
              if (renewed) setToken(renewed);
            });
          } else if (await isSessionRejected(response)) {
            // Only an explicit rejection of the token by our API logs the user
            // out. A 403, an HTML page from a captive portal or a 5xx from a
            // flaky gateway must NOT drop the session.
            localStorage.removeItem(TOKEN_KEY);
            localStorage.removeItem(USER_KEY);
            localStorage.removeItem(IS_COACH_KEY);
            setToken(null);
            setUser(null);
          } else if (cachedUser) {
            setToken(savedToken);
            setUser(cachedUser);
          }
        } catch {
          // Network error / timeout: keep the token and the cached user (offline mode)
          if (cachedUser) {
            setToken(savedToken);
            setUser(cachedUser);
          }
        } finally {
          window.clearTimeout(timer);
        }
      }

      setIsLoading(false);
    };

    loadAuth();
  }, []);

  const login = async (email: string, password: string) => {
    const { token, user } = await postAuth(
      "/auth/login",
      { email, password },
      "Nieprawidłowy email lub hasło",
    );

    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    setToken(token);
    setUser(user);
  };

  const register = async (data: {
    email: string;
    password: string;
    firstName: string;
    termsVersion?: string;
  }) => {
    const { token, user } = await postAuth(
      "/auth/register",
      data,
      "Nie udało się założyć konta",
    );

    // Auto-login after successful registration
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    setToken(token);
    setUser(user);
  };

  const logout: AuthContextType["logout"] = async (options) => {
    // Logging out while looking at a person ends the view; the admin stays signed in (ADR 110).
    if (viewedUserId) return leaveView();
    // Queued reports live in this account's local store, which logout wipes: send them first, count what is left.
    if (navigator.onLine) await flushQueuedFeedback().catch(() => 0);
    const pending = options?.skipUnsyncedPrompt
      ? 0
      : (await localStore.getPendingSyncOperations().catch(() => [])).length +
        (await queuedFeedbackCount().catch(() => 0));
    if (pending > 0 && !(await options?.confirmUnsynced?.(pending))) return;

    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(IS_COACH_KEY);
    clearStartPlan();
    // Stop the sync and await the wipe before the session ends, so an
    // in-flight sync cannot write this account's data back afterwards.
    await syncManager.shutdown();
    await localStore
      .clearAll()
      .catch((error) => console.error("[Auth] Failed to clear local data:", error));
    setToken(null);
    setUser(null);
  };

  const refreshUser = async () => {
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      const fresh = await accountRequest<User>("/me", "GET");
      // Logged out meanwhile: a late answer must not bring the user back without a session.
      if (token && !localStorage.getItem(TOKEN_KEY)) return;
      localStorage.setItem(USER_KEY, JSON.stringify(fresh));
      setUser(fresh);
    } catch {
      // The change itself succeeded; the next session check picks it up.
    }
  };

  const changeBodyWeight = (change: { date: string; kg: number | null }) =>
    setUser((current) => {
      if (!current) return current;
      const next = { ...current, bodyWeights: applyBodyWeight(parseBodyWeights(current.bodyWeights), change) };
      localStorage.setItem(USER_KEY, JSON.stringify(next));
      return next;
    });

  const saveBodyWeight = async (change: { date: string; kg: number | null }) => {
    const previous = parseBodyWeights(user?.bodyWeights).find((e) => e.date === change.date)?.kg ?? null;
    changeBodyWeight(change);
    try {
      const fresh = await accountRequest<User>("/me", "PATCH", { bodyWeight: change });
      localStorage.setItem(USER_KEY, JSON.stringify(fresh));
      setUser(fresh);
    } catch (error) {
      changeBodyWeight({ date: change.date, kg: previous });
      throw error;
    }
  };

  const changeTimedExercises = (change: (own: Record<string, boolean>) => Record<string, boolean>) =>
    setUser((current) => {
      if (!current) return current;
      const next = { ...current, timedExercises: change({ ...current.timedExercises }) };
      localStorage.setItem(USER_KEY, JSON.stringify(next));
      return next;
    });

  const saveExerciseTimed = async (exerciseId: string, timed: boolean) => {
    const previous = user?.timedExercises?.[exerciseId];
    changeTimedExercises((own) => ({ ...own, [exerciseId]: timed }));
    try {
      const fresh = await accountRequest<User>("/me", "PATCH", { exerciseTimed: { exerciseId, timed } });
      localStorage.setItem(USER_KEY, JSON.stringify(fresh));
      setUser(fresh);
    } catch (error) {
      changeTimedExercises((own) => {
        if (previous === undefined) delete own[exerciseId];
        else own[exerciseId] = previous;
        return own;
      });
      throw error;
    }
  };

  const changeActivePlanKey = (activePlanKey: string | null) =>
    setUser((current) => {
      if (!current) return current;
      const next = { ...current, activePlanKey };
      localStorage.setItem(USER_KEY, JSON.stringify(next));
      return next;
    });

  const setActivePlanKey = async (key: string | null) => {
    const previous = user?.activePlanKey ?? null;
    changeActivePlanKey(key);
    try {
      const fresh = await accountRequest<User>("/me", "PATCH", { activePlanKey: key });
      localStorage.setItem(USER_KEY, JSON.stringify(fresh));
      setUser(fresh);
    } catch (error) {
      changeActivePlanKey(previous);
      throw error;
    }
  };

  // Hint and training settings (ADR 149, 173): the device's copy follows the account, and changes made here wait until the account has them.
  const userId = user?.id;
  const accountHints = user?.hintSettings;
  const accountTraining = user?.trainingSettings;
  useEffect(() => {
    // The view took them over when it loaded and never sends any.
    if (!userId || viewedUserId || accountHints === undefined) return;
    if (accountTraining !== undefined) {
      adoptAccountTraining(userId, accountTraining);
      refreshUnits();
    }
    adoptAccountHints(userId, accountHints);
    let sending = false;
    let stopped = false;
    const send = async () => {
      const hints = waitingHints();
      // A server that does not know them would drop them without a word.
      const training = accountTraining === undefined ? null : waitingTraining();
      if ((!hints && !training) || sending || stopped || !navigator.onLine) return;
      sending = true;
      try {
        const fresh = await accountRequest<User>("/me", "PATCH", { ...(hints && { hintSettings: hints }), ...(training && { trainingSettings: training }) });
        // Logged out meanwhile: a late answer must not bring the user back.
        if (localStorage.getItem(TOKEN_KEY)) {
          if (hints) hintsSent(hints);
          if (training) trainingSent(training);
          localStorage.setItem(USER_KEY, JSON.stringify(fresh));
          setUser(fresh);
        }
      } catch (error) {
        console.warn("[Auth] Settings wait for the next try:", error);
        return;
      } finally {
        sending = false;
      }
      void send(); // a change made while this one was on its way
    };
    const retry = () => void send();
    setHintListener(retry);
    window.addEventListener("online", retry);
    // An installed PWA is resumed for days without a restart.
    document.addEventListener("visibilitychange", retry);
    retry();
    return () => {
      stopped = true;
      setHintListener(null);
      window.removeEventListener("online", retry);
      document.removeEventListener("visibilitychange", retry);
    };
  }, [userId, accountHints, accountTraining]);

  const changePassword = async (currentPassword: string, newPassword: string) => {
    setToken(await requestPasswordChange(currentPassword, newPassword));
  };

  const deleteAccount = async (password: string) => {
    await accountRequest("/account", "DELETE", { password });
    if (user) [user.id, adminDrafts(user.id)].forEach((owner) => keepDraftsOf(owner, []));
    // Nothing is left on the server to sync to, so the unsynced-changes prompt is skipped.
    await logout({ skipUnsyncedPrompt: true });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        login,
        register,
        logout,
        refreshUser,
        saveBodyWeight,
        saveExerciseTimed,
        setActivePlanKey,
        changePassword,
        deleteAccount,
        isLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
