// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authFetch, BODY_TIMEOUT_MS, FETCH_TIMEOUT_MS, ForeignResponseError, isSessionRejected, RequestTimeoutError } from "./auth";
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

  it("asks the server every time, but lets it answer \"not changed\" (#473)", async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await authFetch("http://x/api/test");
    expect(fetchMock).toHaveBeenCalledWith("http://x/api/test", expect.objectContaining({ cache: "no-cache" }));
  });
});

describe("a workout change on its way to the server (#507)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("makes server workouts read meanwhile stale, a plain read does not", async () => {
    let answer = () => {};
    vi.stubGlobal("fetch", () => new Promise((resolve) => { answer = () => resolve({ ok: true, status: 200 }); }));
    const before = localStore.getWorkoutWriteEpoch();

    const read = authFetch("http://x/api/workouts");
    expect(localStore.workoutsChangedSince(before)).toBe(false);
    answer();
    await read;

    const save = authFetch("http://x/api/workouts/items/i1/sets", { method: "POST" });
    expect(localStore.workoutsChangedSince(before)).toBe(true);
    answer();
    await save;
    // The read may come back after the save it did not see.
    expect(localStore.workoutsChangedSince(before)).toBe(true);
    expect(localStore.workoutsChangedSince(localStore.getWorkoutWriteEpoch())).toBe(false);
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
    ["a 403 from a proxy", 403, JSON.stringify({ success: false })],
    ["a 401 with foreign JSON", 401, JSON.stringify({ message: "proxy auth required" })],
  ])("keeps the session on %s", async (_name, status, body) => {
    respond(status, body);
    const res = await authFetch("http://x/api/test");
    expect(res.status).toBe(status);
    expect(localStorage.getItem(TOKEN_KEY)).toBe("tok");
  });

  it.each([
    ["a Wi-Fi login page", 200, "text/html"],
    ["a 401 page", 401, "text/html"],
    ["the hosting's 404", 404, "text/plain; charset=utf-8"],
    ["a 502 page", 502, "text/html"],
  ])("%s is no answer of the API: like no connection, the session stays", async (_name, status, type) => {
    respond(status, "<html>", type);
    const request = authFetch("http://x/api/test");
    await expect(request).rejects.toBeInstanceOf(ForeignResponseError);
    await expect(request).rejects.toBeInstanceOf(TypeError);
    expect(localStorage.getItem(TOKEN_KEY)).toBe("tok");
  });

  it("gives up on a body that never ends", async () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal("fetch", async (_url: string, init: RequestInit) =>
        new Response(
          new ReadableStream({ start: (c) => init.signal?.addEventListener("abort", () => c.error(new DOMException("aborted", "AbortError"))) }),
          { headers: { "Content-Type": "application/json" } },
        ));
      const read = (await authFetch("http://x/api/test")).json();
      const assertion = expect(read).rejects.toThrow("aborted");
      await vi.advanceTimersByTimeAsync(BODY_TIMEOUT_MS + 1);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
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
