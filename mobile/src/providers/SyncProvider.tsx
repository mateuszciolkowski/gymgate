import NetInfo, { useNetInfo } from "@react-native-community/netinfo";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { Image } from "expo-image";
import { AppState } from "react-native";
import { adoptDeviceGoals } from "@/features/settings/adoptDeviceGoals";
import { setHintListener } from "@/features/settings/progressionStore";
import { adoptHints, sendHints } from "@/features/settings/syncHints";
import { createPhotoPrefetcher } from "@/features/workouts/photoPrefetch";
import { makeClock } from "@/sync/clock";
import { createSyncEngine, type SyncEngine, type SyncEngineState, type SyncEventSource, type SyncReason } from "@/sync";
import { useDbOptional } from "./DbProvider";
import { useSession } from "./SessionProvider";

const appForeground: SyncEventSource = (trigger) => {
  const sub = AppState.addEventListener("change", (s) => s === "active" && trigger("foreground"));
  return () => sub.remove();
};
const networkBack: SyncEventSource = (trigger) => NetInfo.addEventListener((s) => s.isConnected && trigger("network"));

const IDLE: SyncEngineState = { status: "idle", pending: 0, lastSuccessAt: null, openIssues: 0, lastError: null };
const noSubscribe = () => () => undefined;
/** Photos of favourite plans and the active workout go to the disk cache after each sync, for offline use (#143). */
const prefetchPhotos = createPhotoPrefetcher((urls) => Image.prefetch(urls, "disk"));

interface SyncContextValue {
  engine: SyncEngine | null;
  state: SyncEngineState;
  /** Device reports no connection (NetInfo) or the last cycle could not reach the server. */
  offline: boolean;
}

const SyncContext = createContext<SyncContextValue>({ engine: null, state: IDLE, offline: false });

/** Creates the sync engine of the open database and feeds it the app-foreground and network events. */
export function SyncProvider({ children }: { children: ReactNode }) {
  const { session, state: sessionState } = useSession();
  const dbValue = useDbOptional();
  const db = dbValue?.db ?? null;
  const [engine, setEngine] = useState<SyncEngine | null>(null);
  const net = useNetInfo();

  useEffect(() => {
    if (!db) return;
    let cancelled = false;
    let created: SyncEngine | null = null;
    void session.deviceId().then((deviceId) => {
      if (cancelled) return;
      created = createSyncEngine({
        db,
        api: session.api,
        deviceId,
        now: makeClock(db),
        isPaused: () => session.getState().status !== "active",
        sources: [appForeground, networkBack],
      });
      created.start();
      setEngine(created);
    });
    return () => {
      cancelled = true;
      created?.stop();
      setEngine(null);
    };
  }, [db, session]);

  // A new login after "reauthRequired" resumes the paused engine.
  useEffect(() => {
    if (sessionState.status === "active") engine?.requestSync("manual");
  }, [sessionState.status, engine]);

  const state = useSyncExternalStore(engine?.subscribe ?? noSubscribe, engine?.getState ?? (() => IDLE));
  // A pull may have changed the profile row (name edited in the PWA, confirmed new e-mail): show it without a restart.
  useEffect(() => session.reloadUser(), [session, state.lastSuccessAt]);
  useEffect(() => {
    if (db && state.lastSuccessAt) void prefetchPhotos(db).catch((e) => console.warn("photo prefetch failed:", e));
  }, [db, state.lastSuccessAt]);
  // The server answered: send the feedback reports written offline (#144).
  useEffect(() => {
    if (state.status === "idle" && state.lastSuccessAt) void session.flushFeedback().catch((e) => console.warn("feedback flush failed:", e));
  }, [session, state.status, state.lastSuccessAt]);
  // A weekly goal set on this device before it moved to the account (ADR 022).
  useEffect(() => {
    if (!dbValue || !engine || state.status !== "idle" || !state.lastSuccessAt) return;
    const { db, userId, newId } = dbValue;
    if (adoptDeviceGoals({ db, userId, newId, now: makeClock(db) })) engine.requestSync("local-write");
    if (adoptHints({ db, userId, newId, now: makeClock(db) })) engine.requestSync("local-write");
  }, [dbValue, engine, state.status, state.lastSuccessAt]);
  // A change of the hint settings goes to the account (ADR 149).
  useEffect(() => {
    if (!dbValue || !engine) return;
    const { db, userId, newId } = dbValue;
    setHintListener(() => {
      if (sendHints({ db, userId, newId, now: makeClock(db) })) engine.requestSync("local-write");
    });
    return () => setHintListener(null);
  }, [dbValue, engine]);
  const offline = net.isConnected === false || state.status === "offline";
  const value = useMemo(() => ({ engine, state, offline }), [engine, state, offline]);
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export const useSync = (): SyncContextValue => useContext(SyncContext);

/** Stable function: asks the engine to sync (no-op until the engine exists). */
export function useSyncRequest(): (reason: SyncReason) => void {
  const { engine } = useSync();
  return useCallback((reason) => engine?.requestSync(reason), [engine]);
}
