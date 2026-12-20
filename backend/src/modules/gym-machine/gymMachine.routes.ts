import { Router } from "express";
import { authMiddleware } from "../../common/middleware/auth.js";
import { validate } from "../../common/middleware/validate.js";
import * as controller from "./gymMachine.controller.js";
import { createGymMachineSchema, gymMachineIdSchema, updateGymMachineSchema } from "./gymMachine.schema.js";

const router = Router();

router.get("/", authMiddleware, controller.getAll);
router.post("/", authMiddleware, validate(createGymMachineSchema), controller.create);
router.patch("/:id", authMiddleware, validate(updateGymMachineSchema), controller.update);
router.delete("/:id", authMiddleware, validate(gymMachineIdSchema), controller.remove);

export { router as gymMachineRouter };
