import { Router } from "express";
import { authMiddleware } from "../../common/middleware/auth.js";
import { validate } from "../../common/middleware/validate.js";
import { syncPullRateLimiter, syncRateLimiter } from "../../common/middleware/rateLimit.js";
import * as syncController from "./sync.controller.js";
import { changedWorkoutsSchema, pullSchema, pushSchema } from "./sync.schema.js";

export const syncRouter = Router();

syncRouter.use(authMiddleware);

// Limiter after auth: it is keyed by user id.
syncRouter.post("/push", syncRateLimiter, validate(pushSchema), syncController.push);
syncRouter.get("/pull", syncPullRateLimiter, validate(pullSchema), syncController.pull);
syncRouter.post("/workouts", syncPullRateLimiter, validate(changedWorkoutsSchema), syncController.changedWorkouts);
