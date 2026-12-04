import { randomUUID } from "expo-crypto";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { AppState } from "react-native";
import { closeAppDb, deleteAppDb, openAppDb } from "@/db/open";
import { createSession, type AccountSwitchOptions, type Session, type SessionState } from "@/session";
import { secureStore } from "@/session/secureStore";

interface SessionContextValue {
  session: Session;
  state: SessionState;
  /** False until the stored session was read (no network involved). */
  ready: boolean;
  /** Reading the stored session threw; `ready` stays false. Retried on app foreground and by `retryRestore`. */
  restoreFailed: boolean;
  retryRestore: () => void;
  login: Session["login"];
  register: Session["register"];
  logout: Session["logout"];
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children, session: injected }: { children: ReactNode; session?: Session }) {
  const session = useMemo(
    () => injected ?? createSession({ store: secureStore, openDb: openAppDb, deleteDb: deleteAppDb, newId: randomUUID }),
    [injected],
  );
  const state = useSyncExternalStore(session.subscribe, session.getState);
  const [ready, setReady] = useState(false);
  const [restoreFailed, setRestoreFailed] = useState(false);

  // A failed read (Keychain locked, database open/migration error) is not "signed out": stay not ready and retry.
  const restore = useCallback(() => {
    session.restore().then(
      () => {
        setRestoreFailed(false);
        setReady(true);
      },
      (error: unknown) => {
        console.warn("session restore failed:", error);
        setRestoreFailed(true);
      },
    );
  }, [session]);
  useEffect(restore, [restore]);
  useEffect(() => {
    if (!restoreFailed) return;
    const sub = AppState.addEventListener("change", (s) => s === "active" && restore());
    return () => sub.remove();
  }, [restoreFailed, restore]);

  // Leaving an account (switch or "keep my data" logout) closes its file handle; the data stays on disk.
  const login = useCallback<Session["login"]>(
    async (email: string, password: string, o?: AccountSwitchOptions) => {
      const previous = session.getUserId();
      const db = await session.login(email, password, o);
      const now = session.getUserId();
      if (previous && previous !== now) closeAppDb(previous);
      return db;
    },
    [session],
  );
  const logout = useCallback<Session["logout"]>(
    async (o) => {
      const userId = session.getUserId();
      await session.logout(o);
      if (userId) closeAppDb(userId);
    },
    [session],
  );

  const value = useMemo(
    () => ({ session, state, ready, restoreFailed, retryRestore: restore, login, register: session.register, logout }),
    [session, state, ready, restoreFailed, restore, login, logout],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside <SessionProvider>");
  return ctx;
}
