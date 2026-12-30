import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { findSessionInfo } from "../../modules/user/user.repository.js";
import { watchActivity } from "../../modules/activity/activity.service.js";
import { viewAs } from "./viewAs.js";

const JWT_SECRET = process.env.JWT_SECRET;

export interface AuthRequest extends Request {
  userId?: string;
  userEmail?: string;
  userIsAdmin?: boolean;
}

export const authMiddleware = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    if (!JWT_SECRET) {
      console.error("FATAL: JWT_SECRET is not defined");
      return res
        .status(500)
        .json({ success: false, error: "Błąd konfiguracji serwera" });
    }

    const token = req.headers.authorization?.replace("Bearer ", "");

    if (!token) {
      return res
        .status(401)
        .json({ success: false, error: "Brak tokenu autoryzacji" });
    }

    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] }) as {
      userId: string;
      email: string;
      tv?: number;
    };

    // The token must still match the account: a deleted user or a password change/reset
    // (tokenVersion bump) ends the session. Tokens issued before `tv` existed count as version 0.
    let session;
    try {
      session = await findSessionInfo(decoded.userId);
    } catch (dbError) {
      // A database problem is not an invalid session: answering 401 would log users out.
      console.error("Auth lookup failed:", dbError);
      return res.status(503).json({ success: false, error: "Serwer chwilowo niedostępny" });
    }
    if (!session || (decoded.tv ?? 0) !== session.tokenVersion) {
      return res
        .status(401)
        .json({ success: false, error: "Sesja wygasła. Zaloguj się ponownie." });
    }

    // Marked for deletion (ADR 110): the session ends, the data stays.
    if (session.deletionRequestedAt) {
      return res.status(401).json({ success: false, error: "Konto jest zablokowane i czeka na usunięcie." });
    }

    req.userId = decoded.userId;
    req.userEmail = decoded.email;
    req.userIsAdmin = session.isAdmin;

    if (req.headers["x-view-as"] !== undefined) return await viewAs(req, res, next);
    // In this try a failure of the journal would sign the person out.
    await watchActivity(req, res, decoded.userId).catch((error) => console.error("Activity journal failed:", error));
    next();
  } catch (error) {
    res
      .status(401)
      .json({ success: false, error: "Nieprawidłowy lub wygasły token" });
  }
};
