import { Router } from "express";
import { authMiddleware } from "../../common/middleware/auth.js";
import { validate } from "../../common/middleware/validate.js";
import * as controller from "./gymMachine.controller.js";
import { createGymMachineSchema, gymMachineIdSchema, listGymMachinesSchema, saveMachinePhotoSchema, sharedMachinesSchema, updateGymMachineSchema } from "./gymMachine.schema.js";

const router = Router();

router.get("/", authMiddleware, validate(listGymMachinesSchema), controller.getAll);
router.get("/shared", authMiddleware, validate(sharedMachinesSchema), controller.getShared);
router.post("/", authMiddleware, validate(createGymMachineSchema), controller.create);
router.patch("/:id", authMiddleware, validate(updateGymMachineSchema), controller.update);
router.delete("/:id", authMiddleware, validate(gymMachineIdSchema), controller.remove);
router.get("/:id/photo", authMiddleware, validate(gymMachineIdSchema), controller.getPhoto);
router.put("/:id/photo", authMiddleware, validate(saveMachinePhotoSchema), controller.savePhoto);
router.delete("/:id/photo", authMiddleware, validate(gymMachineIdSchema), controller.removePhoto);

export { router as gymMachineRouter };
