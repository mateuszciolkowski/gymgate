import { Router } from "express";
import { authMiddleware } from "../../common/middleware/auth.js";
import { validate } from "../../common/middleware/validate.js";
import * as controller from "./push.controller.js";
import { deviceSchema } from "./push.schema.js";

const router = Router();
router.use(authMiddleware);

router.get("/key", controller.key);
router.post("/devices", validate(deviceSchema), controller.add);
// A POST, not a DELETE: the address is long and would end up in access logs as a URL.
router.post("/devices/remove", validate(deviceSchema), controller.remove);

export { router as pushRouter };
