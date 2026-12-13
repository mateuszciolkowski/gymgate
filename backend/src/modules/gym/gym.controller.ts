import type { Response } from "express";
import { sendError } from "../../common/errors.js";
import type { AuthRequest } from "../../common/middleware/auth.js";
import * as gymService from "./gym.service.js";

const actorOf = (req: AuthRequest): gymService.Actor => ({ userId: req.userId!, isAdmin: req.userIsAdmin ?? false });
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

export const getAll = handle(200, (req) => gymService.listGyms(req.userId!));
export const create = handle(201, (req) => gymService.createGym(req.body, actorOf(req)));
export const update = handle(200, (req) => gymService.updateGym(idOf(req), req.body, actorOf(req)));
export const remove = handle(204, (req) => gymService.deleteGym(idOf(req), actorOf(req)));
