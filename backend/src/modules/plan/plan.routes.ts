import { Router } from "express";
import { PlanController } from "./plan.controller.js";
import { validate } from "../../common/middleware/validate.js";
import { authMiddleware } from "../../common/middleware/auth.js";
import {
  createPlanSchema,
  updatePlanSchema,
  getPlanSchema,
  duplicatePlanSchema,
  listPlansSchema,
} from "./plan.schema.js";

const router = Router();
const controller = new PlanController();

router.get("/", authMiddleware, validate(listPlansSchema), controller.getAll);

router.get(
  "/:id",
  authMiddleware,
  validate(getPlanSchema),
  controller.getById,
);

router.get(
  "/:id/history",
  authMiddleware,
  validate(getPlanSchema),
  controller.history,
);

router.post(
  "/:id/versions",
  authMiddleware,
  validate(getPlanSchema),
  controller.newVersion,
);

router.post("/", authMiddleware, validate(createPlanSchema), controller.create);

router.put(
  "/:id",
  authMiddleware,
  validate(updatePlanSchema),
  controller.update,
);

router.delete(
  "/:id",
  authMiddleware,
  validate(getPlanSchema),
  controller.delete,
);

router.post(
  "/:id/duplicate",
  authMiddleware,
  validate(duplicatePlanSchema),
  controller.duplicate,
);

router.post(
  "/:id/favorite",
  authMiddleware,
  validate(getPlanSchema),
  controller.favorite,
);

router.delete(
  "/:id/favorite",
  authMiddleware,
  validate(getPlanSchema),
  controller.unfavorite,
);

export { router as planRouter };
