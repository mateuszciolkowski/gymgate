// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { accountRequest, changePassword, RENEW_INTERVAL_MS, renewSession } from "./account";

const TOKEN_KEY = "gymgate_token";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Stubs fetch with one answer (or a thrower) and returns the mock to inspect calls. */
const stubFetch = (answer: () => Response | Promise<Response>) => {
  const mock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => answer());
  vi.stubGlobal("fetch", mock);
  return mock;
};

beforeEach(() => {
  localStorage.setItem(TOKEN_KEY, "old-token");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("changePassword", () => {
  it("replaces the stored token with the one the server returns", async () => {
    const fetchMock = stubFetch(() => json(200, { success: true, data: { token: "new-token" } }));

    await expect(changePassword("current", "next123")).resolves.toBe("new-token");

    expect(localStorage.getItem(TOKEN_KEY)).toBe("new-token");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/auth\/change-password$/);
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({ currentPassword: "current", newPassword: "next123" });
    expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer old-token");
  });

  it("shows the API's error and keeps the session on a wrong current password (403)", async () => {
    stubFetch(() => json(403, { success: false, error: "Nieprawidłowe hasło" }));

    await expect(changePassword("wrong", "next123")).rejects.toThrow("Nieprawidłowe hasło");
    expect(localStorage.getItem(TOKEN_KEY)).toBe("old-token");
  });
});

describe("accountRequest errors", () => {
  it("prefers the field message of a validation error", async () => {
    stubFetch(() =>
      json(400, {
        success: false,
        error: "Validation failed",
        details: [{ path: "body.newPassword", message: "Hasło musi mieć co najmniej 8 znaków" }],
      }),
    );
    await expect(accountRequest("/change-password", "POST", {})).rejects.toThrow(
      "Hasło musi mieć co najmniej 8 znaków",
    );
  });

  it("shows an English error of an older server in Polish", async () => {
    stubFetch(() => json(403, { success: false, error: "Unauthorized: You can only edit your own exercises" }));
    await expect(accountRequest("/me", "PATCH", {})).rejects.toThrow("Możesz edytować tylko własne ćwiczenia");
  });

  it("turns a network failure and a non-JSON answer into readable Polish messages", async () => {
    stubFetch(() => {
      throw new TypeError("Failed to fetch");
    });
    await expect(accountRequest("/me", "PATCH", {})).rejects.toThrow("Brak połączenia z serwerem");

    stubFetch(() => new Response("<html>Bad Gateway</html>", { status: 502 }));
    await expect(accountRequest("/me", "PATCH", {})).rejects.toThrow("Serwer jest chwilowo niedostępny");
  });
});

describe("renewSession", () => {
  const NOW = 1_800_000_000_000;
  const renewed = () => json(200, { success: true, data: { token: "renewed-token" } });

  it("stores the fresh token and does not ask again for 24 hours", async () => {
    const fetchMock = stubFetch(renewed);

    await expect(renewSession(NOW)).resolves.toBe("renewed-token");
    expect(localStorage.getItem(TOKEN_KEY)).toBe("renewed-token");
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/auth\/renew$/);
    expect(fetchMock.mock.calls[0][1]?.method).toBe("POST");

    await expect(renewSession(NOW + RENEW_INTERVAL_MS - 1)).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await renewSession(NOW + RENEW_INTERVAL_MS);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does nothing offline or without a token", async () => {
    const fetchMock = stubFetch(renewed);

    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    await expect(renewSession(NOW)).resolves.toBeNull();

    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    localStorage.removeItem(TOKEN_KEY);
    await expect(renewSession(NOW)).resolves.toBeNull();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["a network error", () => { throw new TypeError("Failed to fetch"); }],
    ["a 500 from the API", () => json(500, { success: false, error: "boom" })],
    ["a 401 HTML page from a captive portal", () => new Response("<html>Login</html>", { status: 401 })],
    ["a 403", () => json(403, { success: false })],
    ["a 200 without a token", () => json(200, { success: true, data: null })],
  ])("ignores %s: keeps the token and retries on the next load", async (_name, answer) => {
    stubFetch(answer);

    await expect(renewSession(NOW)).resolves.toBeNull();
    expect(localStorage.getItem(TOKEN_KEY)).toBe("old-token");

    // A failure does not start the 24 h throttle.
    const fetchMock = stubFetch(renewed);
    await expect(renewSession(NOW + 1000)).resolves.toBe("renewed-token");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not overwrite a token that changed while the request was in flight", async () => {
    stubFetch(() => {
      localStorage.setItem(TOKEN_KEY, "token-from-change-password");
      return renewed();
    });

    await expect(renewSession(NOW)).resolves.toBeNull();
    expect(localStorage.getItem(TOKEN_KEY)).toBe("token-from-change-password");
  });

  it("ends the session, without throwing, when our API rejects the token (401)", async () => {
    stubFetch(() => json(401, { success: false, error: "Sesja wygasła. Zaloguj się ponownie." }));

    await expect(renewSession(NOW)).resolves.toBeNull();
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });
});
