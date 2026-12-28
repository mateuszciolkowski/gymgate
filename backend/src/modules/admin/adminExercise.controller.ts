import type { NextFunction, Request, Response } from "express";
import { readPhotoFile } from "./adminExercise.service.js";

/** A photo kept in the database, public like the files in backend/uploads. */
export const sendPhotoFile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const image = await readPhotoFile(req.params.name as string);
    if (!image) return next();
    res.set({ "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" }).send(image);
  } catch (error) {
    next(error);
  }
};
