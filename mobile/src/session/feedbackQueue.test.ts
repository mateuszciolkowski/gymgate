import { HttpError, NetworkError, ReauthRequiredError } from "../api/errors";
import { feedbackQueue } from "../db/schema";
import { openNodeDb } from "../db/testing";
import { flushFeedback, isFeedbackRateLimited, queueFeedback, shouldQueueFeedback } from "./feedbackQueue";

const report = (message: string) => ({ type: "BUG", message, context: { client: "app" } });

describe("feedback queue (#144)", () => {
  it("queues only reports that never reached the server", () => {
    expect(shouldQueueFeedback(new NetworkError("offline"))).toBe(true);
    expect(shouldQueueFeedback(new ReauthRequiredError())).toBe(true);
    expect(shouldQueueFeedback(new HttpError(429, "limit", {}))).toBe(false);
    expect(shouldQueueFeedback(new HttpError(500, "boom", {}))).toBe(false);
    expect(isFeedbackRateLimited(new HttpError(429, "limit", {}))).toBe(true);
    expect(isFeedbackRateLimited(new HttpError(500, "boom", {}))).toBe(false);
  });

  it("sends oldest first, drops a report refused with 400 and stops at a rate limit", async () => {
    const db = openNodeDb();
    queueFeedback(db, report("b"), "2", "2026-12-10T10:00:02.000Z");
    queueFeedback(db, report("a"), "1", "2026-12-10T10:00:01.000Z");
    queueFeedback(db, report("bad"), "3", "2026-12-10T10:00:03.000Z");
    queueFeedback(db, report("c"), "4", "2026-12-10T10:00:04.000Z");
    queueFeedback(db, report("d"), "5", "2026-12-10T10:00:05.000Z");
    const sent: string[] = [];
    const post = jest.fn(async (body: { message: string }) => {
      if (body.message === "bad") throw new HttpError(400, "Validation failed", {});
      if (body.message === "d") throw new HttpError(429, "limit", {});
      sent.push(body.message);
    });

    expect(await flushFeedback(db, post)).toBe(3);
    expect(sent).toEqual(["a", "b", "c"]);
    const left = db.select().from(feedbackQueue).all();
    expect(left.map((r) => [r.id, r.attempts, r.lastError])).toEqual([["5", 1, "limit"]]);
  });
});
