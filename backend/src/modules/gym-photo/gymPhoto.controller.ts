import type { Response } from "express";
import { sendError } from "../../common/errors.js";
import type { AuthRequest } from "../../common/middleware/auth.js";
import type { GymPhotoKey } from "./gymPhoto.schema.js";
import * as service from "./gymPhoto.service.js";

const handle =
  (fn: (userId: string, key: GymPhotoKey, req: AuthRequest) => Promise<unknown>) =>
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const data = await fn(req.userId!, req.params as unknown as GymPhotoKey, req);
      if (data === undefined) res.status(204).send();
      else res.json({ success: true, data });
    } catch (error) {
      sendError(res, error);
    }
  };

export const get = handle((userId, key) => service.getPhoto(userId, key));
export const save = handle((userId, key, req) => service.savePhoto(userId, key, (req.body as { image: string }).image));
export const remove = handle((userId, key) => service.deletePhoto(userId, key));
