import fs from "node:fs";
import path from "node:path";
import type { RequestHandler } from "express";

/**
 * Serves the WebP copy of an exercise photo under its JPEG address (#584, ADR 136): about five times smaller, with no
 * new names in the database or in installed apps. A client that does not accept WebP gets the JPEG.
 */
export const webpPhotos = (uploads: string): RequestHandler => {
  const copies = new Set(fs.readdirSync(path.join(uploads, "exercise-photos")).filter((f) => f.endsWith(".webp")));
  return (req, res, next) => {
    const name = /^\/exercise-photos\/([^/?]+)\.jpeg(?=$|\?)/.exec(req.url)?.[1];
    if (!name || !copies.has(`${decode(name)}.webp`)) return next();
    res.vary("Accept");
    if (req.accepts("image/webp")) req.url = req.url.replace(/\.jpeg(?=$|\?)/, ".webp");
    next();
  };
};

/** A broken escape is left as it is: the static handler answers it. */
function decode(name: string): string {
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}
