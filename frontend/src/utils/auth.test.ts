// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authFetch, FETCH_TIMEOUT_MS, isSessionRejected, RequestTimeoutError } from "./auth";
import { localStore } from "./localStore";

describe("authFetch timeout", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("rejects with a TypeError subclass when the request hangs (weak signal)", async () => {
    vi.stubGlobal(
      "fetch",
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
        }),
    );

    const promise = authFetch("http://x/api/test");
    const assertion = expect(promise).rejects.toBeInstanceOf(RequestTimeoutError);
    await vi.advanceTimersByTimeAsync(FETCH_TIMEOUT_MS + 1);
    await assertion;
    await expect(promise).rejects.toBeInstanceOf(TypeError);
  });

  it("returns the response when the server answers in time", async () => {
    vi.stubGlobal("fetch", async () => ({ ok: true, status: 200 }));
    const res = await authFetch("http://x/api/test");
    expect(res.status).toBe(200);
  });
});

describe("authFetch marks a workout change being sent (#507)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("a refresh begun before, during or right after the change counts as older than it", async () => {
    let answer: (r: unknown) => void = () => {};
    vi.stubGlobal("fetch", () => new Promise((resolve) => (answer = resolve)));
    const before = localStore.getWorkoutWriteEpoch();
    const sending = authFetch("http://x/api/workouts/items/i1/sets", { method: "POST" });
    const during = localStore.getWorkoutWriteEpoch();
    expect(localStore.getWorkoutWriteEpoch() === during).toBe(false);
    answer({ ok: true, status: 201 });
    await sending;
    const after = localStore.getWorkoutWriteEpoch();
    expect([before, during]).not.toContain(after);
    expect(localStore.getWorkoutWriteEpoch()).toBe(after);
  });

  it("reading workouts or changing something else marks nothing", async () => {
    vi.stubGlobal("fetch", async () => ({ ok: true, status: 200 }));
    const before = localStore.getWorkoutWriteEpoch();
    await authFetch("http://x/api/workouts");
    await authFetch("http://x/api/plans", { method: "POST" });
    expect(localStore.getWorkoutWriteEpoch()).toBe(before);
  });
});

describe("authFetch session handling", () => {
  const TOKEN_KEY = "gymgate_token";
  const respond = (status: number, body: string, contentType = "application/json") =>
    vi.stubGlobal(
      "fetch",
      async () => new Response(body, { status, headers: { "Content-Type": contentType } }),
    );

  beforeEach(() => {
    localStorage.setItem(TOKEN_KEY, "tok");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("ends the session only on a 401 carrying the API's JSON error shape", async () => {
    respond(401, JSON.stringify({ success: false, error: "Nieprawidłowy lub wygasły token" }));
    await expect(authFetch("http://x/api/test")).rejects.toThrow("Sesja wygasła");
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it.each([
    ["a 403 from a captive portal / proxy", 403, JSON.stringify({ success: false })],
    ["a 401 with an HTML body", 401, "<html>Login to Wi-Fi</html>"],
    ["a 401 with foreign JSON", 401, JSON.stringify({ message: "proxy auth required" })],
    ["a 502 HTML page", 502, "<html>Bad Gateway</html>"],
  ])("keeps the session on %s", async (_name, status, body) => {
    respond(status, body, "text/html");
    const res = await authFetch("http://x/api/test");
    expect(res.status).toBe(status);
    expect(localStorage.getItem(TOKEN_KEY)).toBe("tok");
  });
});

describe("isSessionRejected", () => {
  it("is true only for 401 + { success: false }", async () => {
    const json = (status: number, body: unknown) =>
      new Response(JSON.stringify(body), { status });
    expect(await isSessionRejected(json(401, { success: false, error: "x" }))).toBe(true);
    expect(await isSessionRejected(json(403, { success: false }))).toBe(false);
    expect(await isSessionRejected(json(401, { success: true }))).toBe(false);
    expect(await isSessionRejected(new Response("<html>", { status: 401 }))).toBe(false);
    expect(await isSessionRejected(json(500, { success: false }))).toBe(false);
  });
});
