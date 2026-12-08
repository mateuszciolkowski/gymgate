import type { Response } from "express";
import { sendError } from "../../common/errors.js";
import type { AuthRequest } from "../../common/middleware/auth.js";
import type { CreateFeedbackInput } from "./feedback.schema.js";
import { createFeedback } from "./feedback.service.js";

export const postFeedback = async (req: AuthRequest, res: Response) => {
  try {
    await createFeedback(req.body as CreateFeedbackInput, req.userId!);
    res.status(201).json({ success: true, data: null });
  } catch (error) {
    sendError(res, error);
  }
};
