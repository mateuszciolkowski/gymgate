import type { Response } from "express";
import { sendError } from "../../common/errors.js";
import type { AuthRequest } from "../../common/middleware/auth.js";
import * as service from "./coach.service.js";
import * as settings from "./clientSettings.service.js";
import * as tips from "./clientTips.service.js";

type Params = { id: string; clientId: string; planKey: string; exerciseId: string };
const paramsOf = (req: AuthRequest) => req.params as unknown as Params;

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

export const me = handle(200, (req) => service.getMe(req.userId!));
export const seen = handle(204, (req) => service.markSeen(req.userId!, req.body.ids));
export const invite = handle(201, (req) => service.createInvite(req.userId!));
export const preview = handle(200, (req) => service.previewInvite(req.body.code, req.userId!));
export const accept = handle(200, (req) => service.acceptInvite(req.body.code, req.userId!, req.body.weightAndGym));
export const removeLink = handle(204, (req) => service.removeLink(paramsOf(req).id, req.userId!));
export const sharing = handle(204, (req) => service.setSharing(paramsOf(req).id, req.userId!, req.body.weightAndGym));
export const clients = handle(200, (req) => service.listClients(req.userId!));
export const clientPlans = handle(200, (req) => service.getClientPlans(req.userId!, paramsOf(req).clientId));
export const clientWorkouts = handle(200, (req) => service.getClientWorkouts(req.userId!, paramsOf(req).clientId));
export const publish = handle(200, (req) => service.publishPlan(req.userId!, paramsOf(req).clientId, req.body));
export const activePlan = handle(200, (req) => service.setActivePlan(req.userId!, paramsOf(req).clientId, req.body.planKey));
export const removePlan = handle(204, (req) => service.deletePlan(req.userId!, paramsOf(req).clientId, paramsOf(req).planKey));
export const clientSettings = handle(200, (req) => settings.getSettings(req.userId!, paramsOf(req).clientId));
export const saveClientSettings = handle(200, (req) => settings.saveSettings(req.userId!, paramsOf(req).clientId, req.body));
export const clientTips = handle(200, (req) => tips.getTips(req.userId!, paramsOf(req).clientId));
export const saveClientTip = handle(200, (req) => tips.saveTip(req.userId!, paramsOf(req).clientId, paramsOf(req).exerciseId, req.body));
