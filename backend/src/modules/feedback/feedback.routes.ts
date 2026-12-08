import { Router } from "express";
import { authMiddleware } from "../../common/middleware/auth.js";
import { feedbackRateLimiter } from "../../common/middleware/rateLimit.js";
import { validate } from "../../common/middleware/validate.js";
import { postFeedback } from "./feedback.controller.js";
import { createFeedbackSchema } from "./feedback.schema.js";

export const feedbackRouter = Router();

feedbackRouter.post("/", authMiddleware, feedbackRateLimiter, validate(createFeedbackSchema), postFeedback);
