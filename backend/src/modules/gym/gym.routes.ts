import { Router } from "express";
import { authMiddleware } from "../../common/middleware/auth.js";
import { validate } from "../../common/middleware/validate.js";
import * as controller from "./gym.controller.js";
import { createGymSchema, gymIdSchema, updateGymSchema } from "./gym.schema.js";

const router = Router();

router.get("/", authMiddleware, controller.getAll);
router.post("/", authMiddleware, validate(createGymSchema), controller.create);
router.patch("/:id", authMiddleware, validate(updateGymSchema), controller.update);
router.delete("/:id", authMiddleware, validate(gymIdSchema), controller.remove);

export { router as gymRouter };
