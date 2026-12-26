import { Router } from "express";
import { authMiddleware } from "../../common/middleware/auth.js";
import { validate } from "../../common/middleware/validate.js";
import * as controller from "./gymPhoto.controller.js";
import { gymPhotoKeySchema, saveGymPhotoSchema } from "./gymPhoto.schema.js";

const router = Router();

router.get("/:exerciseId/:gymId", authMiddleware, validate(gymPhotoKeySchema), controller.get);
router.put("/:exerciseId/:gymId", authMiddleware, validate(saveGymPhotoSchema), controller.save);
router.delete("/:exerciseId/:gymId", authMiddleware, validate(gymPhotoKeySchema), controller.remove);

export { router as gymPhotoRouter };
