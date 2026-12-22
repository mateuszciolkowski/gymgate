import type { Response } from "express";
import { sendError } from "../../common/errors.js";
import type { AuthRequest } from "../../common/middleware/auth.js";
import * as service from "./push.service.js";

export const key = (_req: AuthRequest, res: Response): void => void res.json({ success: true, data: service.getPublicKey() });

const change =
  (run: (userId: string, address: string) => Promise<unknown>) =>
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      await run(req.userId!, req.body.address);
      res.status(204).send();
    } catch (error) {
      sendError(res, error);
    }
  };

export const add = change(service.addDevice);
export const remove = change(service.removeDevice);
