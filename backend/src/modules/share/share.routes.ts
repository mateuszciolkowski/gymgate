import { Router, type Request, type Response } from "express";
import { sendError } from "../../common/errors.js";
import { authMiddleware, type AuthRequest } from "../../common/middleware/auth.js";
import { sharedPageRateLimiter } from "../../common/middleware/rateLimit.js";
import * as service from "./share.service.js";

const handle =
  (fn: (req: AuthRequest) => Promise<unknown>) =>
  async (req: Request, res: Response): Promise<void> => {
    try {
      res.json({ success: true, data: (await fn(req)) ?? null });
    } catch (error) {
      sendError(res, error);
    }
  };

export const shareRouter = Router();

shareRouter.get("/workouts/:workoutId", authMiddleware, handle((req) => service.getShare(req.params.workoutId!, req.userId!)));
shareRouter.post("/workouts/:workoutId", authMiddleware, handle((req) => service.createShare(req.params.workoutId!, req.userId!)));
shareRouter.delete("/workouts/:workoutId", authMiddleware, handle((req) => service.deleteShare(req.params.workoutId!, req.userId!)));

// Public. Never cached, so a link that was switched off stops working at once.
shareRouter.get(
  "/:token",
  sharedPageRateLimiter,
  (_req, res, next) => {
    res.set({ "Cache-Control": "no-store", "X-Robots-Tag": "noindex" });
    next();
  },
  handle((req) => service.getSharedWorkout(req.params.token!)),
);
