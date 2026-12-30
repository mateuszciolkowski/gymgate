import rateLimit from "express-rate-limit";
import { PostgresRateLimitStore } from "./postgresRateLimitStore.js";

const isTestEnv = process.env.NODE_ENV === "test";

/**
 * Rate limiter for sensitive auth endpoints (login/register).
 * Protects against brute-force attacks and account enumeration.
 * Skipped in the test environment (NODE_ENV=test) so it does not interfere with tests.
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 10, // max 10 attempts per window per IP
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => isTestEnv,
  store: new PostgresRateLimitStore("auth:"), // shared across serverless instances (#344)
  passOnStoreError: true, // fail open: a DB error must not lock users out
  message: {
    success: false,
    error: "Zbyt wiele prób. Spróbuj ponownie później.",
  },
});

/**
 * Per-address limiter for "forgot password": 3 mails per hour to one address, whatever the IP.
 * Mount after validate() (reads the normalised `req.body.email`).
 */
export const emailRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => isTestEnv,
  store: new PostgresRateLimitStore("email:"),
  passOnStoreError: true,
  keyGenerator: (req) => String((req.body as { email?: unknown } | undefined)?.email ?? "").toLowerCase(),
  message: { success: false, error: "Zbyt wiele prób. Spróbuj ponownie później." },
});

/**
 * Per-user limiter for POST /api/sync/push: 60 requests per minute (PLAN 6.6).
 * Must be mounted after authMiddleware (keyed by user id). `skipInTest` lets
 * unit tests exercise the real limiter; the app instance is skipped under NODE_ENV=test.
 */
export const createUserRateLimiter = (limit: number, skipInTest = true) =>
  rateLimit({
    windowMs: 60 * 1000,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skip: () => skipInTest && isTestEnv,
    keyGenerator: (req) => (req as { userId?: string }).userId ?? "anonymous",
    message: { success: false, error: "Zbyt wiele żądań synchronizacji. Spróbuj ponownie za chwilę." },
  });

export const syncRateLimiter = createUserRateLimiter(60);
export const syncPullRateLimiter = createUserRateLimiter(60);

/** Per-user limiter for POST /api/feedback: 20 reports per hour (#157). Mount after authMiddleware. */
export const feedbackRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => isTestEnv,
  keyGenerator: (req) => (req as { userId?: string }).userId ?? "anonymous",
  message: { success: false, error: "Zbyt wiele zgłoszeń. Spróbuj ponownie później." },
});

/** Per-user limiter for typing a coach's invitation code (ADR 074): guessing codes is pointless. Mount after authMiddleware. */
export const coachCodeRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => isTestEnv,
  store: new PostgresRateLimitStore("coach:"), // shared across serverless instances (#344)
  passOnStoreError: true,
  keyGenerator: (req) => (req as { userId?: string }).userId ?? "anonymous",
  message: { success: false, error: "Zbyt wiele prób. Spróbuj ponownie później." },
});

/** Per-address limiter for the public page of a shared workout (ADR 156). */
export const sharedPageRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => isTestEnv,
  message: { success: false, error: "Zbyt wiele prób. Spróbuj ponownie za chwilę." },
});
