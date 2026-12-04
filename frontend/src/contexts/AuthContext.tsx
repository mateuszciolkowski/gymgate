import { createContext, useContext, useState, useEffect } from "react";
import type { ReactNode } from "react";
import { API_BASE } from "@/config/api";
import { localStore } from "@/utils/localStore";
import { syncManager } from "@/utils/syncManager";
import { FETCH_TIMEOUT_MS, isSessionRejected } from "@/utils/auth";

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  isAdmin: boolean;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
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
      result?.error ||
        (result
          ? fallbackError
          : "Serwer jest chwilowo niedostępny. Spróbuj ponownie za chwilę."),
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
            setToken(savedToken);
            setUser(result.data);
            localStorage.setItem(USER_KEY, JSON.stringify(result.data));
          } else if (await isSessionRejected(response)) {
            // Only an explicit rejection of the token by our API logs the user
            // out. A 403, an HTML page from a captive portal or a 5xx from a
            // flaky gateway must NOT drop the session.
            localStorage.removeItem(TOKEN_KEY);
            localStorage.removeItem(USER_KEY);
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
    lastName: string;
    phone?: string;
  }) => {
    const { token, user } = await postAuth(
      "/auth/register",
      data,
      "Błąd rejestracji",
    );

    // Auto-login after successful registration
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    setToken(token);
    setUser(user);
  };

  const logout = async () => {
    const pending = (
      await localStore.getPendingSyncOperations().catch(() => [])
    ).length;
    if (
      pending > 0 &&
      !window.confirm(
        `Masz niezsynchronizowane zmiany (${pending}). Wylogowanie usunie je bezpowrotnie z tego urządzenia. Wylogować mimo to?`,
      )
    ) {
      return;
    }

    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    // Stop the sync and await the wipe before the session ends, so an
    // in-flight sync cannot write this account's data back afterwards.
    await syncManager.shutdown();
    await localStore
      .clearAll()
      .catch((error) => console.error("[Auth] Failed to clear local data:", error));
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, token, login, register, logout, isLoading }}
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
