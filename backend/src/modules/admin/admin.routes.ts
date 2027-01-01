import { Router, type NextFunction, type Response } from "express";
import type { PhotoStage } from "@prisma/client";
import { ForbiddenError, sendError } from "../../common/errors.js";
import { authMiddleware, type AuthRequest } from "../../common/middleware/auth.js";
import { authRateLimiter } from "../../common/middleware/rateLimit.js";
import { validate } from "../../common/middleware/validate.js";
import { reportsSchema, reportStatusSchema } from "../feedback/feedback.schema.js";
import { listReports, setReportStatus } from "../feedback/feedback.service.js";
import * as service from "./admin.service.js";
import * as exercises from "./adminExercise.service.js";
import * as machines from "./adminMachine.service.js";
import { machineNameSchema, machinePhotoSchema, machineSchema } from "./adminMachine.schema.js";
import { mergeExercises } from "./exerciseMerge.service.js";
import { exerciseSchema, exerciseUpdateSchema, mergeSchema, photoKeySchema, photoSchema } from "./adminExercise.schema.js";
import { accountSchema, activePlanSchema, activitySchema, deletionSchema, emailSchema, publishSchema, settingsSchema, userPlanSchema, userSchema, usersSchema, type ActivityQuery } from "./admin.schema.js";

const router = Router();

/** `userIsAdmin` is read from the database on every request, never from the token. */
const adminOnly = (req: AuthRequest, res: Response, next: NextFunction): void => {
  if (req.userIsAdmin) next();
  else sendError(res, new ForbiddenError("To miejsce jest tylko dla administratora"));
};
router.use(authMiddleware, adminOnly);

const handle = (fn: (req: AuthRequest) => Promise<unknown>) => async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    res.json({ success: true, data: (await fn(req)) ?? null });
  } catch (error) {
    sendError(res, error);
  }
};

router.get("/users", validate(usersSchema), handle((req) => service.listUsers(req.query.q as string | undefined)));
router.get("/users/:userId", validate(userSchema), handle((req) => service.openUser(req.userId!, req.params.userId as string)));
router.post("/users/:userId/plans/publish", validate(publishSchema), handle((req) => service.publishPlan(req.userId!, req.params.userId as string, req.body)));
router.post("/users/:userId/active-plan", validate(activePlanSchema), handle((req) => service.setActivePlan(req.userId!, req.params.userId as string, req.body.planKey)));
router.delete("/users/:userId/plans/:planKey", validate(userPlanSchema), handle((req) => service.deletePlan(req.userId!, req.params.userId as string, req.params.planKey as string)));
const subject = (req: AuthRequest) => [req.userId!, req.params.userId as string] as const;
router.get("/users/:userId/settings", validate(userSchema), handle((req) => service.getSettings(...subject(req))));
router.patch("/users/:userId/settings", validate(settingsSchema), handle((req) => service.saveSettings(...subject(req), req.body)));
router.post("/users/:userId/view", validate(userSchema), handle((req) => service.startView(...subject(req))));
router.patch("/users/:userId/account", authRateLimiter, validate(accountSchema), handle((req) => service.renameUser(...subject(req), req.body)));
router.post("/users/:userId/email", authRateLimiter, validate(emailSchema), handle((req) => service.sendEmailChange(...subject(req), req.body)));
router.post("/users/:userId/password-link", authRateLimiter, validate(userSchema), handle((req) => service.sendPasswordLink(...subject(req))));
router.post("/users/:userId/logout", validate(userSchema), handle((req) => service.logoutEverywhere(...subject(req))));
router.post("/users/:userId/deletion", authRateLimiter, validate(deletionSchema), handle((req) => service.requestDeletion(...subject(req), req.body)));
router.delete("/users/:userId/deletion", validate(userSchema), handle((req) => service.cancelDeletion(...subject(req))));
router.delete("/users/:userId", authRateLimiter, validate(deletionSchema), handle((req) => service.deleteForGood(...subject(req), req.body)));
router.get("/exercises", handle(() => exercises.listExercises()));
router.patch("/exercises/:id", validate(exerciseUpdateSchema), handle((req) => exercises.updateExercise(req.userId!, req.params.id as string, req.body)));
router.post("/exercises/:id/share", validate(exerciseSchema), handle((req) => exercises.shareExercise(req.userId!, req.params.id as string)));
router.post("/exercises/:id/merge", validate(mergeSchema), handle((req) => mergeExercises(req.userId!, req.params.id as string, req.body.intoId)));
router.put("/exercises/:id/photos/:stage", validate(photoSchema), handle((req) => exercises.savePhoto(req.userId!, req.params.id as string, req.params.stage as PhotoStage, req.body.image)));
router.delete("/exercises/:id/photos/:stage", validate(photoKeySchema), handle((req) => exercises.deletePhoto(req.userId!, req.params.id as string, req.params.stage as PhotoStage)));
router.get("/machines", handle(() => machines.listMachines()));
router.get("/machines/:id/photo", validate(machineSchema), handle((req) => machines.machinePhoto(req.params.id as string)));
router.post("/machines/:id/share", validate(machineNameSchema), handle((req) => machines.shareMachine(req.userId!, req.params.id as string, req.body)));
router.get("/shared-machines/:id/photo", validate(machineSchema), handle((req) => machines.sharedPhoto(req.params.id as string)));
router.put("/shared-machines/:id/photo", validate(machinePhotoSchema), handle((req) => machines.saveSharedPhoto(req.params.id as string, req.body)));
router.patch("/shared-machines/:id", validate(machineNameSchema), handle((req) => machines.updateShared(req.params.id as string, req.body)));
router.delete("/shared-machines/:id", validate(machineSchema), handle((req) => machines.removeShared(req.params.id as string)));
router.get("/activity", validate(activitySchema), handle((req) => service.listActivity(req.query as ActivityQuery)));
router.get("/feedback", validate(reportsSchema), handle((req) => listReports(req.query.state !== "closed", Number(req.query.page ?? 1))));
router.patch("/feedback/:number", validate(reportStatusSchema), handle((req) => setReportStatus(Number(req.params.number), req.body.status)));
router.get("/log", handle(() => service.listLog()));

export { router as adminRouter };
