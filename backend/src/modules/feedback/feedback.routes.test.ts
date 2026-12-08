import { describe, expect, it } from "vitest";
import { feedbackRouter } from "./feedback.routes.js";
import { authMiddleware } from "../../common/middleware/auth.js";
import { feedbackRateLimiter } from "../../common/middleware/rateLimit.js";
import { createFeedbackSchema } from "./feedback.schema.js";

type Layer = { route?: { path: string; stack: Array<{ handle: unknown }> } };

describe("feedback routes", () => {
  it("POST / requires a session and is rate limited per user, after auth", () => {
    const handlers = (feedbackRouter.stack as unknown as Layer[]).find((l) => l.route?.path === "/")?.route?.stack.map((s) => s.handle) ?? [];
    expect(handlers[0]).toBe(authMiddleware);
    expect(handlers[1]).toBe(feedbackRateLimiter);
  });
});

describe("createFeedbackSchema", () => {
  const valid = { type: "IDEA", message: "  Dodajcie ciemny motyw  ", context: { client: "pwa", screen: "stats", extra: 1 } };

  it("trims the message and strips unknown keys", () => {
    const parsed = createFeedbackSchema.parse({ body: valid });
    expect(parsed.body.message).toBe("Dodajcie ciemny motyw");
    expect(parsed.body.context).toEqual({ client: "pwa", screen: "stats" });
  });

  it.each([
    ["unknown type", { ...valid, type: "SPAM" }],
    ["too short", { ...valid, message: " a " }],
    ["too long", { ...valid, message: "a".repeat(2001) }],
    ["unknown client", { ...valid, context: { client: "desktop" } }],
  ])("refuses %s", (_name, body) => {
    expect(createFeedbackSchema.safeParse({ body }).success).toBe(false);
  });
});
