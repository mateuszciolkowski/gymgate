import { HttpError, NetworkError, ReauthRequiredError } from "../api/errors";
import { createWorkout, getProfile } from "../db/repositories";
import { feedbackQueue, profile } from "../db/schema";
import { openNodeDb, testCtx } from "../db/testing";
import type { Db } from "../db/types";
import { markRejected, nextBatch } from "../sync/outbox";
import { createSession, PendingChangesError, type KeyValueStore } from "./session";

const user = (id: string) => ({ id, email: `${id}@t.pl`, firstName: "T", lastName: "T", phone: null, isAdmin: false, activeWorkoutId: null });
const auth = (id: string, n = 1) => ({ success: true, data: { user: user(id), accessToken: `acc${n}`, accessTokenExpiresIn: 3600, refreshToken: `ref${n}`, refreshTokenExpiresAt: "2027-01-01T00:00:00.000Z" } });
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, get: async (k) => data.get(k) ?? null, set: async (k, v) => void data.set(k, v), remove: async (k) => void data.delete(k) };
}

function setup(route: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const store = memoryStore();
  const dbs = new Map<string, Db>();
  const calls: Array<{ url: string; auth: string | undefined; body: unknown }> = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    const headers = init.headers as Record<string, string>;
    calls.push({ url: url.replace("http://x.test", ""), auth: headers.Authorization, body: init.body ? JSON.parse(init.body as string) : undefined });
    return route(url.replace("http://x.test", ""), init);
  }) as typeof fetch;
  let n = 0;
  const session = createSession({
    baseUrl: "http://x.test",
    fetchImpl,
    store,
    openDb: (id) => dbs.get(id) ?? dbs.set(id, openNodeDb()).get(id)!,
    deleteDb: (id) => void dbs.delete(id),
    newId: () => `dev-${++n}`,
  });
  return { session, store, dbs, calls };
}

describe("session", () => {
  it("sendFeedback posts the report with the access token (#104)", async () => {
    const { session, calls } = setup((url) => (url.endsWith("/login") ? json(200, auth("u1")) : json(201, { success: true, data: null })));
    await session.login("a", "b");
    const input = { type: "BUG", message: "Coś nie działa", context: { client: "app", screen: "stats" } };
    await session.sendFeedback(input);
    const call = calls.find((c) => c.url === "/api/feedback")!;
    expect(call.body).toEqual(input);
    expect(call.auth).toBe("Bearer acc1");
  });

  it("queues a report sent with no connection and sends it on flush (#144)", async () => {
    let online = false;
    const { session, calls, dbs } = setup((url) => {
      if (url.endsWith("/login")) return json(200, auth("u1"));
      if (!online) throw new TypeError("Network request failed");
      return json(201, { success: true, data: null });
    });
    await session.login("a", "b");
    const input = { type: "BUG", message: "Offline", context: { client: "app", screen: "trainings" } };
    expect(await session.sendFeedback(input)).toBe("queued");
    expect(dbs.get("u1")!.select().from(feedbackQueue).all()).toHaveLength(1);

    expect(await session.flushFeedback()).toBe(0); // still offline: kept
    expect(dbs.get("u1")!.select().from(feedbackQueue).get()?.attempts).toBe(1);

    online = true;
    expect(await session.flushFeedback()).toBe(1);
    expect(dbs.get("u1")!.select().from(feedbackQueue).all()).toHaveLength(0);
    expect(calls.filter((c) => c.url === "/api/feedback").at(-1)!.body).toEqual(input);
  });

  it("does not queue a report the server refused (500): the error goes to the form (#144)", async () => {
    const { session, dbs } = setup((url) => (url.endsWith("/login") ? json(200, auth("u1")) : json(500, { success: false, error: "Błąd serwera" })));
    await session.login("a", "b");
    await expect(session.sendFeedback({ type: "BUG", message: "Psuje się", context: { client: "app" } })).rejects.toBeInstanceOf(HttpError);
    expect(dbs.get("u1")!.select().from(feedbackQueue).all()).toHaveLength(0);
  });

  it("queues a report refused by the rate limit: \"limited\" (#157)", async () => {
    const { session, dbs } = setup((url) =>
      url.endsWith("/login") ? json(200, auth("u1")) : json(429, { success: false, error: "Zbyt wiele zgłoszeń. Spróbuj ponownie później." }),
    );
    await session.login("a", "b");
    expect(await session.sendFeedback({ type: "BUG", message: "Za dużo", context: { client: "app" } })).toBe("limited");
    expect(dbs.get("u1")!.select().from(feedbackQueue).all()).toHaveLength(1);
  });

  it("login stores tokens, opens the account database and keeps one stable deviceId", async () => {
    const { session, store, dbs, calls } = setup(() => json(200, auth("u1")));
    await session.login("a@t.pl", "pw");
    expect(session.getState()).toMatchObject({ status: "active", user: { id: "u1" } });
    expect([...dbs.keys()]).toEqual(["u1"]);
    expect(store.data.get("gymgate.refreshToken")).toBe("ref1");
    expect(calls[0]!.body).toMatchObject({ email: "a@t.pl", deviceId: "dev-1" });
    expect(calls[0]!.auth).toBeUndefined();
    await session.login("a@t.pl", "pw");
    expect(calls[1]!.body).toMatchObject({ deviceId: "dev-1" });
  });

  it("401 -> one refresh -> retry; parallel 401s share a single refresh", async () => {
    let valid = "acc1";
    const { session, calls } = setup((url, init) => {
      if (url.endsWith("/login")) return json(200, auth("u1"));
      if (url.endsWith("/refresh")) {
        valid = "acc2";
        return json(200, auth("u1", 2));
      }
      return (init.headers as Record<string, string>).Authorization === `Bearer ${valid}` ? json(200, { success: true, data: "ok" }) : json(401, { success: false, error: "expired" });
    });
    await session.login("a", "b");
    valid = "other"; // server now rejects acc1
    const results = await Promise.all([session.api.get("/api/x"), session.api.get("/api/y"), session.api.get("/api/z")]);
    expect(results).toHaveLength(3);
    expect(calls.filter((c) => c.url.endsWith("/refresh"))).toHaveLength(1);
    expect(calls.find((c) => c.url.endsWith("/refresh"))!.body).toEqual({ refreshToken: "ref1" });
    expect(session.getState().status).toBe("active");
  });

  it("refresh refused (401) -> reauthRequired; data and outbox stay; further calls fail fast without the network", async () => {
    const { session, dbs, store, calls } = setup((url) => (url.endsWith("/login") ? json(200, auth("u1")) : url.endsWith("/refresh") ? json(401, { success: false, error: "no" }) : json(401, { success: false, error: "expired" })));
    const db = await session.login("a", "b");
    createWorkout(testCtx(db, "u1"));
    await expect(session.api.get("/api/x")).rejects.toBeInstanceOf(ReauthRequiredError);
    expect(session.getState()).toMatchObject({ status: "reauthRequired", user: { id: "u1" } });
    const before = calls.length;
    await expect(session.api.post("/api/sync/push", {})).rejects.toBeInstanceOf(ReauthRequiredError);
    expect(calls.length).toBe(before);
    expect(dbs.has("u1")).toBe(true);
    expect(store.data.has("gymgate.refreshToken")).toBe(false);
  });

  it("network errors, timeouts and 5xx never change the session state", async () => {
    let mode: "net" | "5xx" | "ok" = "net";
    const { session } = setup((url) => {
      if (url.endsWith("/login")) return json(200, auth("u1"));
      if (url.endsWith("/refresh")) {
        if (mode === "net") throw new TypeError("Network request failed");
        return mode === "5xx" ? json(503, { success: false, error: "busy" }) : json(200, auth("u1", 2));
      }
      return json(401, { success: false, error: "expired" });
    });
    await session.login("a", "b");
    await expect(session.api.get("/api/x")).rejects.toBeInstanceOf(NetworkError);
    expect(session.getState().status).toBe("active");
    mode = "5xx";
    await expect(session.api.get("/api/x")).rejects.toBeInstanceOf(HttpError);
    expect(session.getState().status).toBe("active");
  });

  it("restore() opens the local data without the network and reports reauthRequired after a refused refresh", async () => {
    const { session, store, dbs, calls } = setup((url) => (url.endsWith("/login") ? json(200, auth("u1")) : json(401, { success: false, error: "x" })));
    await session.login("a", "b");
    expect(getProfile(dbs.get("u1")!)).toMatchObject({ id: "u1", email: "u1@t.pl" }); // saved by login, not only by pull
    const again =createSession({ baseUrl: "http://x.test", store, openDb: (id) => dbs.get(id)!, deleteDb: () => undefined, newId: () => "n", fetchImpl: (() => { throw new Error("offline"); }) as never });
    expect(await again.restore()).toMatchObject({ status: "active", user: { id: "u1" } });
    expect(calls).toHaveLength(1);
    await expect(again.api.get("/x")).rejects.toThrow(); // lazy refresh fails offline: still active
    expect(again.getState().status).toBe("active");
    const refused = createSession({ baseUrl: "http://x.test", store, openDb: (id) => dbs.get(id)!, deleteDb: () => undefined, newId: () => "n", fetchImpl: (async () => json(401, { success: false, error: "x" })) as never });
    await refused.restore();
    await expect(refused.api.get("/x")).rejects.toBeInstanceOf(ReauthRequiredError);
    const afterRestart = createSession({ baseUrl: "http://x.test", store, openDb: (id) => dbs.get(id)!, deleteDb: () => undefined, newId: () => "n" });
    expect((await afterRestart.restore()).status).toBe("reauthRequired");
  });

  it("restore() without a profile row (build that was killed before the first pull) still opens the account", async () => {
    const { session, store, dbs } = setup(() => json(200, auth("u1")));
    await session.login("a", "b");
    dbs.get("u1")!.delete(profile).run();
    const again = createSession({ baseUrl: "http://x.test", store, openDb: (id) => dbs.get(id)!, deleteDb: () => undefined, newId: () => "n" });
    expect(await again.restore()).toEqual({ status: "active", user: null });
    expect(again.getUserId()).toBe("u1");
    expect(again.getDb()).toBe(dbs.get("u1"));
  });

  it("login keeps a local, still unsent active-workout pointer", async () => {
    const { session, dbs } = setup(() => json(200, { ...auth("u1"), data: { ...auth("u1").data, user: { ...user("u1"), activeWorkoutId: "server-w" } } }));
    const db = await session.login("a", "b");
    const w = createWorkout(testCtx(db, "u1"));
    await session.logout({ pendingChanges: "keep" });
    await session.login("a", "b");
    expect(getProfile(dbs.get("u1")!)?.activeWorkoutId).toBe(w.id);
  });

  it("logout with discard and account deletion sign out before the database is deleted", async () => {
    const seen: string[] = [];
    const store = memoryStore();
    const db = openNodeDb();
    const session = createSession({
      baseUrl: "http://x.test",
      store,
      fetchImpl: (async (url: string) => (url.endsWith("/login") ? json(200, auth("u1")) : json(200, { success: true, data: null }))) as never,
      openDb: () => db,
      deleteDb: () => void seen.push(`${session.getState().status}:${String(session.getDb())}`),
      newId: () => "n",
    });
    await session.login("a", "b");
    createWorkout(testCtx(db, "u1"));
    await session.logout({ pendingChanges: "discard" });
    await session.login("a", "b");
    await session.deleteAccount("pw");
    expect(seen).toEqual(["signedOut:null", "signedOut:null"]);
    expect(store.data.has("gymgate.userId")).toBe(false);
  });

  /** Account u1 whose access token is refused and whose refresh hangs until `release()`. */
  function hangingRefresh() {
    let who = "u1";
    let release: () => void = () => undefined;
    const gate = new Promise<void>((r) => (release = r));
    const ctx = setup(async (url) => {
      if (url.endsWith("/login")) return json(200, who === "u1" ? auth("u1") : auth(who, 3));
      if (url.endsWith("/refresh")) {
        await gate;
        return json(200, auth("u1", 2));
      }
      if (url.endsWith("/logout")) return json(200, { success: true, data: null });
      return json(401, { success: false, error: "expired" });
    });
    const refreshStarted = async () => {
      while (!ctx.calls.some((c) => c.url.endsWith("/refresh"))) await new Promise((r) => setTimeout(r, 0));
    };
    return { ...ctx, release: () => release(), refreshStarted, switchTo: (id: string) => (who = id) };
  }

  it("a token refresh that finishes after logout does not store tokens again", async () => {
    const { session, store, release, refreshStarted } = hangingRefresh();
    await session.login("a", "b");
    const request = session.api.get("/api/x");
    await refreshStarted();
    await session.logout();
    release();
    await expect(request).rejects.toBeInstanceOf(ReauthRequiredError);
    expect(store.data.has("gymgate.accessToken")).toBe(false);
    expect(store.data.has("gymgate.refreshToken")).toBe(false);
    expect(session.getState().status).toBe("signedOut");
  });

  it("a request of account A is not retried after a switch to account B and leaves B's tokens alone", async () => {
    const { session, store, calls, release, refreshStarted, switchTo } = hangingRefresh();
    await session.login("a", "b");
    const request = session.api.post("/api/sync/push", { ops: ["A"] });
    await refreshStarted();
    await session.logout();
    switchTo("u2");
    await session.login("c", "d");
    release();
    await expect(request).rejects.toBeInstanceOf(ReauthRequiredError);
    expect(calls.filter((c) => c.url === "/api/sync/push").map((c) => c.auth)).toEqual(["Bearer acc1"]);
    expect(store.data.get("gymgate.refreshToken")).toBe("ref3");
    expect(store.data.get("gymgate.accessToken")).toBe("acc3");
    expect(session.getState()).toMatchObject({ status: "active", user: { id: "u2" } });
  });

  it("re-login to the same account resumes; another account with unsent changes needs an explicit decision", async () => {
    let who = "u1";
    const { session, dbs, store } = setup((url) => (url.includes("/login") ? json(200, auth(who)) : json(200, { success: true, data: null })));
    const db = await session.login("a", "b");
    createWorkout(testCtx(db, "u1"));
    await session.logout({ pendingChanges: "keep" });
    expect(session.getState().status).toBe("signedOut");
    expect(dbs.has("u1")).toBe(true);
    who = "u2";
    await expect(session.login("c", "d")).rejects.toBeInstanceOf(PendingChangesError);
    expect(session.getState().status).toBe("signedOut");
    expect(store.data.has("gymgate.refreshToken")).toBe(false);
    await session.login("c", "d", { allowAccountSwitch: true });
    expect(session.getState().user?.id).toBe("u2");
    expect([...dbs.keys()].sort()).toEqual(["u1", "u2"]);
    who = "u1";
    await session.logout();
    expect(await session.login("a", "b")).toBe(db); // the same local database again
  });

  it("after a 'keep my data' logout an app restart stays signed out and opens no database", async () => {
    const { session, dbs, store } = setup((url) => (url.includes("/login") ? json(200, auth("u1")) : json(200, { success: true, data: null })));
    const db = await session.login("a", "b");
    createWorkout(testCtx(db, "u1"));
    await session.logout({ pendingChanges: "keep" });
    const opened: string[] = [];
    const restarted = createSession({ baseUrl: "http://x.test", store, openDb: (id) => (opened.push(id), dbs.get(id)!), deleteDb: () => undefined, newId: () => "n" });
    expect((await restarted.restore()).status).toBe("signedOut");
    expect(opened).toEqual([]);
    expect(restarted.getDb()).toBeNull();
  });

  it("logout: pending changes need a choice; revokes the refresh token; empty outbox deletes the database", async () => {
    const { session, dbs, calls, store } = setup((url) => (url.endsWith("/login") ? json(200, auth("u1")) : json(200, { success: true, data: null })));
    const db = await session.login("a", "b");
    createWorkout(testCtx(db, "u1"));
    await expect(session.logout()).rejects.toBeInstanceOf(PendingChangesError);
    expect(session.getState().status).toBe("active");
    await session.logout({ pendingChanges: "discard" });
    expect(calls.at(-1)).toMatchObject({ url: "/api/auth/mobile/logout", body: { refreshToken: "ref1" } });
    expect(dbs.has("u1")).toBe(false);
    expect(store.data.has("gymgate.userId")).toBe(false);
    expect(store.data.get("gymgate.deviceId")).toBe("dev-1");
  });

  it("logout asks also when the only changes left are ones the server refused", async () => {
    const { session, dbs } = setup((url) => (url.endsWith("/login") ? json(200, auth("u1")) : json(200, { success: true, data: null })));
    const db = await session.login("a", "b");
    createWorkout(testCtx(db, "u1"));
    for (const op of nextBatch(db)) markRejected(db, op.opId, { code: "stale_start", error: "x", current: null }, "2026-01-01T12:00:00.000Z");
    await expect(session.logout()).rejects.toEqual(new PendingChangesError(1));
    await session.logout({ pendingChanges: "keep" });
    expect(dbs.has("u1")).toBe(true);
  });

  it("logout sends queued feedback first; reports it cannot send count as unsent changes (#144)", async () => {
    let online = false;
    const { session, dbs, calls } = setup((url) => {
      if (url.endsWith("/login")) return json(200, auth("u1"));
      if (!online) throw new TypeError("Network request failed");
      return json(201, { success: true, data: null });
    });
    await session.login("a", "b");
    expect(await session.sendFeedback({ type: "BUG", message: "Offline", context: { client: "app" } })).toBe("queued");
    await expect(session.logout()).rejects.toEqual(new PendingChangesError(1));
    expect(dbs.get("u1")!.select().from(feedbackQueue).all()).toHaveLength(1);

    online = true;
    await session.logout();
    expect(calls.filter((c) => c.url === "/api/feedback")).toHaveLength(3); // queued, failed flush, sent flush
    expect(session.getState().status).toBe("signedOut");
    expect(dbs.has("u1")).toBe(false);
  });

  it("logout still succeeds when revoking fails (best effort)", async () => {
    const { session } = setup((url) => {
      if (url.endsWith("/login")) return json(200, auth("u1"));
      throw new TypeError("offline");
    });
    await session.login("a", "b");
    await session.logout();
    expect(session.getState().status).toBe("signedOut");
  });

  it("deleteAccount sends the password; success removes database and tokens, 403 changes nothing", async () => {
    let wrong = true;
    const { session, dbs, store, calls } = setup((url) => {
      if (url.endsWith("/login")) return json(200, auth("u1"));
      return wrong ? json(403, { success: false, error: "Nieprawidłowe hasło" }) : json(200, { success: true, data: null });
    });
    await session.login("a", "b");
    await expect(session.deleteAccount("bad")).rejects.toMatchObject({ status: 403 });
    expect(session.getState().status).toBe("active");
    wrong = false;
    await session.deleteAccount("pw");
    expect(calls.at(-1)).toMatchObject({ url: "/api/auth/account", body: { password: "pw" } });
    expect(dbs.has("u1")).toBe(false);
    expect(store.data.has("gymgate.refreshToken")).toBe(false);
    expect(session.getState().status).toBe("signedOut");
  });
});

describe("account self-service", () => {
  it("changePassword sends this login's refresh token and replaces the access token; the refresh token stays", async () => {
    const { session, store, calls } = setup((url) => {
      if (url.endsWith("/login")) return json(200, auth("u1"));
      if (url.endsWith("/change-password")) return json(200, { success: true, data: { token: "acc-new" } });
      return json(200, { success: true, data: "ok" });
    });
    await session.login("a", "b");
    await session.changePassword("old-pw", "new-pw");
    expect(calls.at(-1)).toEqual({ url: "/api/auth/change-password", auth: "Bearer acc1", body: { currentPassword: "old-pw", newPassword: "new-pw", refreshToken: "ref1" } });
    expect(store.data.get("gymgate.accessToken")).toBe("acc-new");
    expect(store.data.get("gymgate.refreshToken")).toBe("ref1");
    await session.api.get("/api/x");
    expect(calls.at(-1)!.auth).toBe("Bearer acc-new");
    expect(calls.some((c) => c.url.endsWith("/refresh"))).toBe(false);
    expect(session.getState().status).toBe("active");
  });

  it("changePassword with a wrong current password (403) keeps the session and its tokens", async () => {
    const { session, store, calls } = setup((url) => (url.endsWith("/login") ? json(200, auth("u1")) : json(403, { success: false, error: "Nieprawidłowe hasło" })));
    await session.login("a", "b");
    await expect(session.changePassword("bad", "new-pw")).rejects.toMatchObject({ status: 403, message: "Nieprawidłowe hasło" });
    expect(session.getState().status).toBe("active");
    expect(store.data.get("gymgate.accessToken")).toBe("acc1");
    expect(store.data.get("gymgate.refreshToken")).toBe("ref1");
    expect(calls.some((c) => c.url.endsWith("/refresh"))).toBe(false);
  });

  it("changePassword answered after a logout does not store its token (session generation)", async () => {
    let answer!: (r: Response) => void;
    const { session, store } = setup((url) => {
      if (url.endsWith("/login")) return json(200, auth("u1"));
      if (url.endsWith("/change-password")) return new Promise<Response>((resolve) => (answer = resolve));
      return json(200, { success: true, data: null });
    });
    await session.login("a", "b");
    const pending = session.changePassword("old-pw", "new-pw").catch((e: unknown) => e);
    await new Promise((r) => setTimeout(r, 0));
    await session.logout();
    answer(json(200, { success: true, data: { token: "acc-new" } }));
    expect(await pending).toBeInstanceOf(ReauthRequiredError);
    expect(store.data.has("gymgate.accessToken")).toBe(false);
    expect(session.getState().status).toBe("signedOut");
  });

  it("a password changed on another device: 401 on the token and on the refresh -> reauthRequired, data stays", async () => {
    let changedElsewhere = false;
    const { session, dbs } = setup((url) => {
      if (url.endsWith("/login")) return json(200, auth("u1"));
      return changedElsewhere ? json(401, { success: false, error: "Sesja wygasła. Zaloguj się ponownie." }) : json(200, { success: true, data: "ok" });
    });
    await session.login("a", "b");
    changedElsewhere = true;
    await expect(session.api.get("/api/sync/pull")).rejects.toBeInstanceOf(ReauthRequiredError);
    await expect(session.changePassword("x", "yyyyyy")).rejects.toBeInstanceOf(ReauthRequiredError);
    expect(session.getState()).toMatchObject({ status: "reauthRequired", user: { id: "u1" } });
    expect(dbs.has("u1")).toBe(true);
  });

  it("updateProfile PATCHes /me and updates the local profile row and the session user at once", async () => {
    const { session, calls } = setup((url, init) => {
      if (url.endsWith("/login")) return json(200, auth("u1"));
      return json(200, { success: true, data: { ...user("u1"), ...JSON.parse(init.body as string), updatedAt: "2026-12-04T10:00:00.000Z" } });
    });
    const db = await session.login("a", "b");
    db.update(profile).set({ activeWorkoutId: "w-local" }).run();
    let notified = 0;
    session.subscribe(() => notified++);
    await session.updateProfile({ firstName: "Jan", lastName: "Nowak", phone: null });
    expect(calls.at(-1)).toMatchObject({ url: "/api/auth/me", auth: "Bearer acc1", body: { firstName: "Jan", lastName: "Nowak", phone: null } });
    expect(getProfile(db)).toMatchObject({ id: "u1", firstName: "Jan", lastName: "Nowak", phone: null, activeWorkoutId: "w-local" });
    expect(session.getState().user).toMatchObject({ firstName: "Jan", lastName: "Nowak", email: "u1@t.pl" });
    expect(notified).toBe(1);
  });

  it("reloadUser follows a profile row changed by a pull (confirmed new e-mail) and is silent otherwise", async () => {
    const { session } = setup(() => json(200, auth("u1")));
    const db = await session.login("a", "b");
    let notified = 0;
    session.subscribe(() => notified++);
    session.reloadUser();
    expect(notified).toBe(0);
    db.update(profile).set({ email: "nowy@t.pl" }).run();
    session.reloadUser();
    expect(session.getState().user?.email).toBe("nowy@t.pl");
    expect(notified).toBe(1);
  });

  it("forgotPassword is a public call (no token, also signed out)", async () => {
    const { session, calls } = setup(() => json(200, { success: true, data: null }));
    await session.forgotPassword("ktos@t.pl");
    expect(calls).toEqual([{ url: "/api/auth/forgot-password", auth: undefined, body: { email: "ktos@t.pl" } }]);
  });

  it("register sends the accepted terms version", async () => {
    const { session, calls } = setup(() => json(201, auth("u1")));
    await session.register({ email: "a@t.pl", password: "secret1", firstName: "Jan", lastName: "Nowak", termsVersion: "1.0" });
    expect(calls[0]!.body).toMatchObject({ termsVersion: "1.0", deviceId: "dev-1" });
  });
});
