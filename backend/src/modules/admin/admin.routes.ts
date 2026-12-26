import { Router, type NextFunction, type Response } from "express";
import { ForbiddenError, sendError } from "../../common/errors.js";
import { authMiddleware, type AuthRequest } from "../../common/middleware/auth.js";
import { validate } from "../../common/middleware/validate.js";
import * as service from "./admin.service.js";
import { activePlanSchema, publishSchema, userPlanSchema, userSchema, usersSchema } from "./admin.schema.js";

const router = Router();

/** `userIsAdmin` is read from the database on every request, never from the token. */
const adminOnly = (req: AuthRequest, res: Response, next: NextFunction): void => {
  if (req.userIsAdmin) next();
  else sendError(res, new ForbiddenError("To miejsce jest tylko dla administratora"));
};
router.use(authMiddleware, adminOnly);

const handle = (fn: (req: AuthRequest) => Promise<unknown>) => async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    res.json({ success: true, data: await fn(req) });
  } catch (error) {
    sendError(res, error);
  }
};

router.get("/users", validate(usersSchema), handle((req) => service.listUsers(req.query.q as string | undefined)));
router.get("/users/:userId", validate(userSchema), handle((req) => service.openUser(req.userId!, req.params.userId as string)));
router.post("/users/:userId/plans/publish", validate(publishSchema), handle((req) => service.publishPlan(req.userId!, req.params.userId as string, req.body)));
router.post("/users/:userId/active-plan", validate(activePlanSchema), handle((req) => service.setActivePlan(req.userId!, req.params.userId as string, req.body.planKey)));
router.delete("/users/:userId/plans/:planKey", validate(userPlanSchema), handle(async (req) => {
  await service.deletePlan(req.userId!, req.params.userId as string, req.params.planKey as string);
  return null;
}));
router.get("/log", handle(() => service.listLog()));

export { router as adminRouter };
