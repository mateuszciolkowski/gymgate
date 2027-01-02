import type { AuthData, SessionUser, Transport } from "../api/contract";
import { createApiClient, type RequestOptions } from "../api/client";
import { HttpError, ReauthRequiredError } from "../api/errors";
import { getProfile, saveProfile } from "../db/repositories/profile";
import type { Db } from "../db/types";
import { unsentIssueCount } from "../sync/issues";
import { pendingCount } from "../sync/outbox";
import { flushFeedback as flushQueuedFeedback, isFeedbackRateLimited, queueFeedback, queuedFeedbackCount, shouldQueueFeedback, type FeedbackPayload } from "./feedbackQueue";

/** Platform storage (Keychain/Keystore in the app, a Map in tests). `secureStore` matches. */
export interface KeyValueStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

const KEYS = {
  access: "gymgate.accessToken",
  refresh: "gymgate.refreshToken",
  deviceId: "gymgate.deviceId",
  /** Account whose local database holds this device's data; survives re-auth and "keep my data" logout. */
  userId: "gymgate.userId",
  reauth: "gymgate.reauth",
} as const;

export type SessionStatus = "signedOut" | "active" | "reauthRequired";

export interface SessionState {
  status: SessionStatus;
  user: SessionUser | null;
}

/** Thrown before anything is changed when pending local changes need an explicit user decision. */
export class PendingChangesError extends Error {
  constructor(readonly pending: number) {
    super(`${pending} unsent changes`);
  }
}

export interface SessionOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  store: KeyValueStore;
  /** Opens (and migrates) the local database of an account: `gymgate-{userId}.db`. */
  openDb: (userId: string) => Db;
  /** Closes and deletes that file. */
  deleteDb: (userId: string) => void;
  newId: () => string;
}

export interface AccountSwitchOptions {
  /** Explicit consent to leave unsent changes of the previous account on the device (they wait for that account). */
  allowAccountSwitch?: boolean;
}

export function createSession(opts: SessionOptions) {
  const { store } = opts;
  let accessToken: string | null = null;
  let state: SessionState = { status: "signedOut", user: null };
  let db: Db | null = null;
  /** Account of the open database (the stored id, not the profile row: that one only exists after login or a pull). */
  let userId: string | null = null;
  let refreshing: Promise<void> | null = null;
  let flushing: Promise<number> | null = null;
  /** Bumped on every login, logout and account deletion: work started for an earlier session must not touch this one. */
  let generation = 0;
  const leaveSession = () => {
    generation++;
    refreshing = null;
  };
  const sameSession = (gen: number) => {
    if (gen !== generation) throw new ReauthRequiredError();
  };
  const listeners = new Set<() => void>();

  const set = (next: SessionState) => {
    state = next;
    listeners.forEach((l) => l());
  };
  const client = createApiClient({ baseUrl: opts.baseUrl, fetchImpl: opts.fetchImpl, tokenProvider: { getToken: () => accessToken } });
  /** Unsent and refused changes plus queued feedback reports: all are lost when the account's database is deleted. */
  const unsent = (d: Db) => pendingCount(d) + unsentIssueCount(d) + queuedFeedbackCount(d);
  const pendingOf = (id: string) => unsent(db && userId === id ? db : opts.openDb(id));

  function flushFeedback(): Promise<number> {
    if (!db) return Promise.resolve(0);
    // Single-flight: two overlapping runs would send the same report twice.
    flushing ??= flushQueuedFeedback(db, (body) => request("/api/feedback", { method: "POST", body })).finally(() => {
      flushing = null;
    });
    return flushing;
  }

  async function deviceId(): Promise<string> {
    const existing = await store.get(KEYS.deviceId);
    if (existing) return existing;
    const id = opts.newId();
    await store.set(KEYS.deviceId, id);
    return id;
  }

  /** `gen`: the session these tokens belong to. A logout or another login in the meantime drops them. */
  async function saveTokens(data: AuthData, gen: number): Promise<void> {
    await saveAccessToken(data.accessToken, gen);
    if (gen === generation) await store.set(KEYS.refresh, data.refreshToken);
  }

  async function saveAccessToken(token: string, gen: number): Promise<void> {
    sameSession(gen);
    accessToken = token;
    await store.set(KEYS.access, token);
  }

  async function reauthRequired(): Promise<never> {
    accessToken = null;
    await store.remove(KEYS.access);
    await store.remove(KEYS.refresh);
    await store.set(KEYS.reauth, "1");
    set({ ...state, status: "reauthRequired" });
    throw new ReauthRequiredError();
  }

  /** Single-flight: parallel callers share one refresh. Only a 401 from the refresh endpoint changes the session. */
  function refresh(): Promise<void> {
    const gen = generation;
    const mine: Promise<void> = (refreshing ??= (async () => {
      const token = await store.get(KEYS.refresh);
      sameSession(gen);
      if (!token) return reauthRequired();
      try {
        const res = await client.post<{ data: AuthData }>("/api/auth/mobile/refresh", { refreshToken: token }, { auth: false });
        await saveTokens(res.data, gen);
      } catch (error) {
        sameSession(gen); // an answer for a session that is gone must not sign the current one out
        if (error instanceof HttpError && error.status === 401) return reauthRequired();
        throw error; // network, timeout, 5xx: session untouched
      }
    })().finally(() => {
      if (refreshing === mine) refreshing = null;
    }));
    return mine;
  }

  /**
   * Authorised request: one refresh + one retry on 401; refresh refused -> ReauthRequiredError. Bound to the session
   * it started in: after a logout or an account switch it fails instead of retrying with the next account's token.
   */
  async function request<T>(path: string, o: RequestOptions = {}): Promise<T> {
    if (state.status !== "active") throw new ReauthRequiredError();
    const gen = generation;
    if (!accessToken) await refresh();
    sameSession(gen);
    try {
      return await client.request<T>(path, o);
    } catch (error) {
      if (!(error instanceof HttpError && error.status === 401)) throw error;
      sameSession(gen);
      await refresh();
      sameSession(gen);
      return client.request<T>(path, o);
    }
  }

  const api: Transport & { put: <T>(path: string, body?: unknown) => Promise<T>; patch: <T>(path: string, body?: unknown) => Promise<T>; delete: (path: string) => Promise<unknown> } = {
    get: (path) => request(path),
    post: (path, body) => request(path, { method: "POST", body }),
    put: (path, body) => request(path, { method: "PUT", body }),
    patch: (path, body) => request(path, { method: "PATCH", body }),
    delete: (path) => request(path, { method: "DELETE" }),
  };

  async function enter(data: AuthData, accept: AccountSwitchOptions): Promise<Db> {
    const previous = await store.get(KEYS.userId);
    if (previous && previous !== data.user.id && !accept.allowAccountSwitch) {
      const pending = pendingOf(previous);
      if (pending > 0) {
        void client.post("/api/auth/mobile/logout", { refreshToken: data.refreshToken }, { auth: false }).catch(() => undefined);
        throw new PendingChangesError(pending);
      }
    }
    leaveSession();
    await saveTokens(data, generation);
    await store.set(KEYS.userId, data.user.id);
    await store.remove(KEYS.reauth);
    db = opts.openDb(data.user.id);
    userId = data.user.id;
    // The profile row must not wait for the first pull: an app kill before it would restore a session without a user.
    // `activeWorkoutId` is left alone on purpose (a local, still unsent pointer wins; pull sets it otherwise).
    const u = data.user;
    saveProfile(db, { id: u.id, email: u.email, firstName: u.firstName, lastName: u.lastName, phone: u.phone ?? null, isAdmin: !!u.isAdmin });
    set({ status: "active", user: data.user });
    return db;
  }

  /**
   * The signed-out state goes out first, so the screens (per-second timers, live queries) and the sync engine are
   * gone before the database is closed and deleted; the keychain round trips in between give React time to unmount.
   */
  async function signOut(leaving: string | null, dropData: boolean): Promise<void> {
    accessToken = null;
    db = null;
    userId = null;
    set({ status: "signedOut", user: null });
    for (const k of [KEYS.access, KEYS.refresh, KEYS.reauth]) await store.remove(k);
    if (leaving && dropData) {
      await store.remove(KEYS.userId);
      opts.deleteDb(leaving);
    }
  }

  /** Copies the profile row into the session state when name, phone or e-mail differ (profile edit, pull). */
  function reloadUser(): void {
    const p = db && state.status !== "signedOut" ? getProfile(db) : null;
    const u = state.user;
    if (!p || (u && u.email === p.email && u.firstName === p.firstName && u.lastName === p.lastName && u.phone === p.phone)) return;
    set({ ...state, user: { ...u, ...p } });
  }

  const authBody = (extra: object) => deviceId().then((id) => ({ ...extra, deviceId: id }));

  return {
    api,
    getState: (): SessionState => state,
    getDb: (): Db | null => db,
    /** Account of the open database; set even when the profile row is missing (`state.user` is null then). */
    getUserId: (): string | null => userId,
    deviceId,
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /** App start: no network. A stored account and refresh token (or a pending re-login) open the local database. */
    async restore(): Promise<SessionState> {
      const gen = generation;
      const storedId = await store.get(KEYS.userId);
      if (!storedId) return state;
      const expired = (await store.get(KEYS.reauth)) !== null;
      // No tokens and no "expired" mark = the user logged out choosing "keep my data": stay signed out, show nothing.
      if (!expired && !(await store.get(KEYS.refresh))) return state;
      const access = await store.get(KEYS.access);
      // Rewrites the two keys that never rotate, so entries of older builds get the current Keychain accessibility.
      await store.set(KEYS.userId, storedId);
      await deviceId().then((id) => store.set(KEYS.deviceId, id));
      if (gen !== generation) return state; // a login finished meanwhile (retry after a failed restore)
      db = opts.openDb(storedId);
      userId = storedId;
      accessToken = access;
      set({ status: expired ? "reauthRequired" : "active", user: getProfile(db) as SessionUser | null });
      return state;
    },

    async login(email: string, password: string, o: AccountSwitchOptions = {}): Promise<Db> {
      const res = await client.post<{ data: AuthData }>("/api/auth/mobile/login", await authBody({ email, password }), { auth: false });
      return enter(res.data, o);
    },

    async register(input: { email: string; password: string; firstName: string; lastName?: string; termsVersion?: string }, o: AccountSwitchOptions = {}): Promise<Db> {
      const res = await client.post<{ data: AuthData }>("/api/auth/mobile/register", await authBody(input), { auth: false });
      return enter(res.data, o);
    },

    /**
     * Signs out. Queued feedback reports are sent first when possible. With unsent changes (outbox ops and reports left
     * in the queue) the caller must choose: "keep" (database stays for the next login of this account)
     * or "discard" (deviation from the PWA, which drops them silently); otherwise PendingChangesError is thrown.
     */
    async logout(o: { pendingChanges?: "keep" | "discard" } = {}): Promise<void> {
      const leaving = userId ?? (await store.get(KEYS.userId));
      // Queued feedback reports go now when the server answers; the ones left count as unsent changes below.
      if (db) await flushFeedback().catch(() => 0);
      const pending = db ? unsent(db) : 0;
      if (pending > 0 && !o.pendingChanges) throw new PendingChangesError(pending);
      leaveSession(); // from here on a token refresh still in flight is dropped instead of stored again
      const refreshToken = await store.get(KEYS.refresh);
      if (refreshToken) await client.post("/api/auth/mobile/logout", { refreshToken }, { auth: false }).catch(() => undefined);
      await signOut(leaving, o.pendingChanges !== "keep");
    },

    /** Needs the network and the password; a wrong password is 403 and leaves the session as it is. */
    async deleteAccount(password: string): Promise<void> {
      const leaving = userId;
      await request("/api/auth/account", { method: "DELETE", body: { password } });
      leaveSession();
      await signOut(leaving, true);
    },
    /** Public and always 200, whether or not the address has an account. The link opens a web page (no deep link). */
    async forgotPassword(email: string): Promise<void> {
      await client.post("/api/auth/forgot-password", { email }, { auth: false });
    },
    /**
     * Sends this login's refresh token, so the server keeps it and logs out every other session; the returned
     * 1-hour access token replaces the stored one. A wrong current password is 403 and leaves the session as it is.
     */
    async changePassword(currentPassword: string, newPassword: string): Promise<void> {
      const gen = generation;
      await refreshing?.catch(() => undefined); // a rotation in flight must finish before the token is read
      sameSession(gen);
      if (state.status !== "active") throw new ReauthRequiredError();
      const refreshToken = await store.get(KEYS.refresh);
      if (!refreshToken) return reauthRequired(); // without it the server would log this device out too
      const res = await request<{ data: { token: string } }>("/api/auth/change-password", { method: "POST", body: { currentPassword, newPassword, refreshToken } });
      await saveAccessToken(res.data.token, gen);
    },
    /** Nothing changes until the link mailed to the new address is opened; the new e-mail then arrives through pull. */
    async changeEmail(password: string, newEmail: string): Promise<void> {
      await request("/api/auth/change-email", { method: "POST", body: { password, newEmail } });
    },
    /** Online only (no outbox). The local profile row follows the response at once; other devices get it through pull. */
    async updateProfile(input: { firstName: string; lastName: string; phone: string | null }): Promise<void> {
      const gen = generation;
      const res = await request<{ data: SessionUser }>("/api/auth/me", { method: "PATCH", body: input });
      sameSession(gen);
      const u = res.data;
      // `activeWorkoutId` stays local, as at login.
      if (db) saveProfile(db, { id: u.id, email: u.email, firstName: u.firstName, lastName: u.lastName, phone: u.phone ?? null, isAdmin: !!u.isAdmin });
      reloadUser();
    },
    /**
     * POST /api/feedback, the server files it as a GitHub issue. Without a connection (or while a new login is needed)
     * the report is kept in `feedback_queue` and sent after the next successful sync (#144): "queued". Refused by the
     * rate limit (429) it is kept the same way: "limited" (#157).
     */
    async sendFeedback(input: FeedbackPayload): Promise<"sent" | "queued" | "limited"> {
      try {
        await request("/api/feedback", { method: "POST", body: input });
        return "sent";
      } catch (error) {
        const limited = isFeedbackRateLimited(error);
        if (!db || (!shouldQueueFeedback(error) && !limited)) throw error;
        queueFeedback(db, input, opts.newId(), new Date().toISOString());
        return limited ? "limited" : "queued";
      }
    },
    /** Sends the reports queued offline; called after a successful sync. */
    flushFeedback,
    reloadUser,
  };
}

export type Session = ReturnType<typeof createSession>;
