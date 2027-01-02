import type { NextFunction, Response } from "express";
import { ForbiddenError, sendError } from "../errors.js";
import { VIEW_MS, loggedSince } from "../../modules/admin/admin.repository.js";
import type { AuthRequest } from "./auth.js";

/** What the PWA reads to show the app. Everything else stays closed: other people's data (coach), own photos, the export, the panel. */
const READABLE = /^\/api\/(auth\/me|exercises|workouts|plans|gyms|gym-machines)(\/|\?|$)/;
/** The privacy policy promises that the administrator does not see these. */
const HIDDEN = /note|^bodyWeights$|^phone$|^(image|thumb)$/i;

/**
 * "Zobacz jak ta osoba" (ADR 110): with `X-View-As: <user id>` an admin reads as that person. Reading only, only after
 * `POST /api/admin/users/:userId/view` wrote it in the log, and without the hidden fields. The admin keeps their own token.
 */
export const viewAs = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const personId = req.headers["x-view-as"];
  try {
    if (!req.userIsAdmin || typeof personId !== "string") throw new ForbiddenError("To miejsce jest tylko dla administratora");
    if (req.method !== "GET" || !READABLE.test(req.originalUrl)) throw new ForbiddenError("To tylko podgląd. Tu niczego nie zmienisz.");
    if (!(await loggedSince(req.userId!, personId, new Date(Date.now() - VIEW_MS), "VIEWED"))) throw new ForbiddenError("Podgląd się skończył. Otwórz go jeszcze raz w panelu.");
  } catch (error) {
    sendError(res, error);
    return;
  }
  req.userId = personId;
  req.userIsAdmin = false;
  const json = res.json.bind(res);
  res.json = (body) => json(JSON.parse(JSON.stringify(body, (key, value) => (HIDDEN.test(key) ? null : value))));
  next();
};
