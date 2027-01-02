import { Router } from "express";
import { authMiddleware } from "../../common/middleware/auth.js";
import { coachCodeRateLimiter } from "../../common/middleware/rateLimit.js";
import { validate } from "../../common/middleware/validate.js";
import * as controller from "./coach.controller.js";
import { acceptSchema, activePlanSchema, clientPlanSchema, clientSchema, clientSettingsSchema, clientTipSchema, codeSchema, linkIdSchema, publishSchema, seenSchema, sharingSchema } from "./coach.schema.js";

const router = Router();
router.use(authMiddleware);

// Both sides
router.get("/me", controller.me);
router.delete("/links/:id", validate(linkIdSchema), controller.removeLink);

// The trainee
router.post("/invites/preview", coachCodeRateLimiter, validate(codeSchema), controller.preview);
router.post("/invites/accept", coachCodeRateLimiter, validate(acceptSchema), controller.accept);
router.patch("/links/:id", validate(sharingSchema), controller.sharing);
router.post("/notices/seen", validate(seenSchema), controller.seen);

// The coach
router.post("/invites", controller.invite);
router.get("/clients", controller.clients);
router.get("/clients/:clientId/plans", validate(clientSchema), controller.clientPlans);
router.get("/clients/:clientId/workouts", validate(clientSchema), controller.clientWorkouts);
router.post("/clients/:clientId/plans/publish", validate(publishSchema), controller.publish);
router.delete("/clients/:clientId/plans/:planKey", validate(clientPlanSchema), controller.removePlan);
router.post("/clients/:clientId/active-plan", validate(activePlanSchema), controller.activePlan);
router.get("/clients/:clientId/settings", validate(clientSchema), controller.clientSettings);
router.patch("/clients/:clientId/settings", validate(clientSettingsSchema), controller.saveClientSettings);
router.get("/clients/:clientId/tips", validate(clientSchema), controller.clientTips);
router.put("/clients/:clientId/tips/:exerciseId", validate(clientTipSchema), controller.saveClientTip);

export { router as coachRouter };
