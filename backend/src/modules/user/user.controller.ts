import type { Response } from "express";
import { sendError, BadRequestError, ForbiddenError } from "../../common/errors.js";
import type { AuthRequest } from "../../common/middleware/auth.js";
import { getUserById as getUser } from "./user.service.js";

export const getUserById = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    if (!id) {
      throw new BadRequestError("Brak identyfikatora użytkownika");
    }

    // Only the account owner or an administrator may fetch the user's data.
    if (req.userId !== id && !req.userIsAdmin) {
      throw new ForbiddenError("Brak uprawnień do danych tego użytkownika");
    }

    const user = await getUser(id);
    // The privacy policy promises that the administrator does not see the phone and the body weight.
    res.json({ success: true, data: req.userId === id ? user : { ...user, phone: null, bodyWeights: null } });
  } catch (error) {
    sendError(res, error);
  }
};
