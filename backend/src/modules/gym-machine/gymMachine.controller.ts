import type { Response } from "express";
import { sendError } from "../../common/errors.js";
import type { AuthRequest } from "../../common/middleware/auth.js";
import * as service from "./gymMachine.service.js";

const idOf = (req: AuthRequest) => (req.params as { id: string }).id;

const handle =
  (status: number, fn: (req: AuthRequest) => Promise<unknown>) =>
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const data = await fn(req);
      if (status === 204) res.status(204).send();
      else res.status(status).json({ success: true, data });
    } catch (error) {
      sendError(res, error);
    }
  };

export const getAll = handle(200, (req) => service.listMachines(req.userId!));
export const create = handle(201, (req) => service.createMachine(req.body, req.userId!));
export const update = handle(200, (req) => service.updateMachine(idOf(req), req.body, req.userId!));
export const remove = handle(204, (req) => service.deleteMachine(idOf(req), req.userId!));
