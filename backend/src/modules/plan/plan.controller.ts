import { runInUserTx } from "../../config/txContext.js";
import type { Response } from "express";
import { PlanService } from "./plan.service.js";
import type { AuthRequest } from "../../common/middleware/auth.js";
import type { PlanTab } from "./plan.schema.js";
import { sendError, ForbiddenError } from "../../common/errors.js";

/** One at a time with sync and a coach's send, which hold the same lock (ADR 074). */
const write = <T>(req: AuthRequest, fn: () => Promise<T>): Promise<T> => runInUserTx(req.userId!, fn);

export class PlanController {
  private service: PlanService;

  constructor() {
    this.service = new PlanService();

    this.getAll = this.getAll.bind(this);
    this.getById = this.getById.bind(this);
    this.create = this.create.bind(this);
    this.update = this.update.bind(this);
    this.delete = this.delete.bind(this);
    this.duplicate = this.duplicate.bind(this);
    this.favorite = this.favorite.bind(this);
    this.unfavorite = this.unfavorite.bind(this);
    this.history = this.history.bind(this);
    this.newVersion = this.newVersion.bind(this);
  }

  async getAll(req: AuthRequest, res: Response) {
    try {
      const tab = (req.query.tab as PlanTab) || "mine";
      const plans = await this.service.getAllPlans(tab, req.userId!);

      res.json({ success: true, data: plans, count: plans.length });
    } catch (error) {
      sendError(res, error);
    }
  }

  async getById(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params as { id: string };
      const plan = await this.service.getPlanById(id, req.userId!);

      res.json({ success: true, data: plan });
    } catch (error) {
      sendError(res, error);
    }
  }

  async create(req: AuthRequest, res: Response) {
    try {
      if (req.body.isGlobal && !req.userIsAdmin) {
        throw new ForbiddenError("Brak uprawnień do tworzenia globalnych planów treningowych");
      }

      const plan = await write(req, () => this.service.createPlan(req.body, req.userId!, req.userIsAdmin));

      res.status(201).json({ success: true, data: plan });
    } catch (error) {
      sendError(res, error);
    }
  }

  async update(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params as { id: string };
      const plan = await write(req, () => this.service.updatePlan(id, req.body, req.userId!, req.userIsAdmin));

      res.json({ success: true, data: plan });
    } catch (error) {
      sendError(res, error);
    }
  }

  async delete(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params as { id: string };
      await write(req, () => this.service.deletePlan(id, req.userId!, req.userIsAdmin));

      res.status(204).send();
    } catch (error) {
      sendError(res, error);
    }
  }

  async duplicate(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params as { id: string };
      const body = req.body as { name?: string; programId?: string; programName?: string | null; outsideGoal?: boolean } | undefined;
      const plan = await write(req, () =>
        this.service.duplicatePlan(id, req.userId!, body?.name, undefined, {
          programId: body?.programId,
          programName: body?.programName,
          outsideGoal: body?.outsideGoal,
        }),
      );

      res.status(201).json({ success: true, data: plan });
    } catch (error) {
      sendError(res, error);
    }
  }

  async favorite(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params as { id: string };
      await this.service.favoritePlan(id, req.userId!);
      res.json({ success: true });
    } catch (error) {
      sendError(res, error);
    }
  }

  async history(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params as { id: string };
      const versions = await this.service.getPlanHistory(id, req.userId!, req.userIsAdmin);
      res.json({ success: true, data: versions });
    } catch (error) {
      sendError(res, error);
    }
  }

  async newVersion(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params as { id: string };
      const plan = await write(req, () => this.service.startNewVersion(id, req.userId!, req.userIsAdmin));
      res.status(201).json({ success: true, data: plan });
    } catch (error) {
      sendError(res, error);
    }
  }

  async unfavorite(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params as { id: string };
      await this.service.unfavoritePlan(id, req.userId!);
      res.status(204).send();
    } catch (error) {
      sendError(res, error);
    }
  }
}
