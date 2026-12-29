import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";

type AuthModule = typeof import("./auth.js");

const SECRET = "test-secret-mw";

const loadMiddleware = async (secret: string | undefined): Promise<AuthModule> => {
  vi.resetModules();
  if (secret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = secret;
  }
  vi.doMock("../../modules/user/user.repository.js", () => ({ findSessionInfo }));
  return (await import("./auth.js")) as AuthModule;
};

// The account row the middleware checks the token against (null = user deleted).
const findSessionInfo = vi.fn();

const makeReqRes = (authHeader?: string) => {
  const req: any = { headers: authHeader ? { authorization: authHeader } : {} };
  const res: any = {
    statusCode: 0,
    body: undefined,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
  const next = vi.fn();
  return { req, res, next };
};

describe("authMiddleware", () => {
  const originalSecret = process.env.JWT_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    findSessionInfo.mockResolvedValue({ tokenVersion: 0, isAdmin: false });
  });
  afterEach(() => {
    process.env.JWT_SECRET = originalSecret;
  });

  it("500 gdy brak JWT_SECRET", async () => {
    const { authMiddleware } = await loadMiddleware(undefined);
    const token = jwt.sign({ userId: "u1", email: "a@a.com" }, "whatever");
    const { req, res, next } = makeReqRes(`Bearer ${token}`);

    await authMiddleware(req, res, next);

    expect(res.statusCode).toBe(500);
    expect(next).not.toHaveBeenCalled();
  });

  it("a failure of the activity journal does not sign the person out (ADR 140)", async () => {
    const { authMiddleware } = await loadMiddleware(SECRET);
    const { req, res, next } = makeReqRes(`Bearer ${jwt.sign({ userId: "u1", email: "a@a.com" }, SECRET)}`);
    // Without a method and with a broken address the journal cannot read the request.
    req.originalUrl = { toString: () => { throw new Error("journal"); } };
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await authMiddleware(req, res, next);
    log.mockRestore();
    expect([next.mock.calls.length, res.statusCode]).toEqual([1, 0]);
  });

  it("401 gdy brak tokenu", async () => {
    const { authMiddleware } = await loadMiddleware(SECRET);
    const { req, res, next } = makeReqRes();

    await authMiddleware(req, res, next);

    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ success: false, error: "Brak tokenu autoryzacji" });
    expect(next).not.toHaveBeenCalled();
  });

  it("401 gdy token nieprawidłowy", async () => {
    const { authMiddleware } = await loadMiddleware(SECRET);
    const { req, res, next } = makeReqRes("Bearer not.a.valid.token");

    await authMiddleware(req, res, next);

    expect(res.statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("401 gdy token podpisany innym sekretem", async () => {
    const { authMiddleware } = await loadMiddleware(SECRET);
    const token = jwt.sign({ userId: "u1", email: "a@a.com" }, "inny-sekret");
    const { req, res, next } = makeReqRes(`Bearer ${token}`);

    await authMiddleware(req, res, next);

    expect(res.statusCode).toBe(401);
  });

  it("przepuszcza poprawny token i ustawia userId/email/isAdmin", async () => {
    findSessionInfo.mockResolvedValue({ tokenVersion: 0, isAdmin: true });
    const { authMiddleware } = await loadMiddleware(SECRET);
    const token = jwt.sign(
      { userId: "u1", email: "a@a.com", isAdmin: true },
      SECRET,
    );
    const { req, res, next } = makeReqRes(`Bearer ${token}`);

    await authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.userId).toBe("u1");
    expect(req.userEmail).toBe("a@a.com");
    expect(req.userIsAdmin).toBe(true);
  });

  it("isAdmin pochodzi z konta, nie z tokenu", async () => {
    const { authMiddleware } = await loadMiddleware(SECRET);
    const token = jwt.sign({ userId: "u2", email: "b@b.com" }, SECRET);
    const { req, res, next } = makeReqRes(`Bearer ${token}`);

    await authMiddleware(req, res, next);

    expect(req.userIsAdmin).toBe(false);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("401 gdy użytkownik już nie istnieje", async () => {
    findSessionInfo.mockResolvedValue(null);
    const { authMiddleware } = await loadMiddleware(SECRET);
    const { req, res, next } = makeReqRes(`Bearer ${jwt.sign({ userId: "u1", email: "a@a.com" }, SECRET)}`);

    await authMiddleware(req, res, next);

    expect(res.statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("401 gdy wersja tokenu jest starsza niż konta (po zmianie hasła); token bez tv liczy się jako 0", async () => {
    findSessionInfo.mockResolvedValue({ tokenVersion: 1, isAdmin: false });
    const { authMiddleware } = await loadMiddleware(SECRET);
    for (const payload of [{ userId: "u1", email: "a@a.com" }, { userId: "u1", email: "a@a.com", tv: 0 }]) {
      const { req, res, next } = makeReqRes(`Bearer ${jwt.sign(payload, SECRET)}`);
      await authMiddleware(req, res, next);
      expect(res.statusCode).toBe(401);
      expect(next).not.toHaveBeenCalled();
    }
    const current = makeReqRes(`Bearer ${jwt.sign({ userId: "u1", email: "a@a.com", tv: 1 }, SECRET)}`);
    await authMiddleware(current.req, current.res, current.next);
    expect(current.next).toHaveBeenCalledTimes(1);
  });

  it("503 (nie 401) gdy baza jest niedostępna: błąd serwera nie wylogowuje", async () => {
    findSessionInfo.mockRejectedValue(new Error("db down"));
    const { authMiddleware } = await loadMiddleware(SECRET);
    const { req, res, next } = makeReqRes(`Bearer ${jwt.sign({ userId: "u1", email: "a@a.com" }, SECRET)}`);

    await authMiddleware(req, res, next);

    expect(res.statusCode).toBe(503);
    expect(next).not.toHaveBeenCalled();
  });
});
