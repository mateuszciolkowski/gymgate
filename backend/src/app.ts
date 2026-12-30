import "./common/zodLocale.js";
import path from "path";
import { fileURLToPath } from "url";
import express, {
  type Express,
  type Request,
  type Response,
  type NextFunction,
} from "express";
import cors from "cors";
import { ZodError } from "zod";

import { AppError, sendError } from "./common/errors.js";
import prisma from "./config/database.js";
import { exerciseRouter } from "./modules/exercise/exercise.routes.js";
import { gymRouter } from "./modules/gym/gym.routes.js";
import { gymMachineRouter } from "./modules/gym-machine/gymMachine.routes.js";
import { gymPhotoRouter } from "./modules/gym-photo/gymPhoto.routes.js";
import userRouter from "./modules/user/user.routes.js";
import workoutRouter from "./modules/workout/workout.routes.js";
import authRouter from "./modules/auth/auth.routes.js";
import { planRouter } from "./modules/plan/plan.routes.js";
import { syncRouter } from "./modules/sync/sync.routes.js";
import { feedbackRouter } from "./modules/feedback/feedback.routes.js";
import { webpPhotos } from "./common/middleware/webpPhotos.js";
import { sendPhotoFile } from "./modules/admin/adminExercise.controller.js";
import { followMerges } from "./modules/exercise/exerciseMerges.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import { shareRouter } from "./modules/share/share.routes.js";
import { coachRouter } from "./modules/coach/coach.routes.js";

// Prisma returns BigInt for some aggregate fields — serialize it as a string.
(BigInt.prototype as unknown as { toJSON: () => string }).toJSON = function () {
  return this.toString();
};

const parseAllowedOrigins = (): string[] => {
  const originsEnv =
    process.env.ALLOWED_ORIGINS ||
    "http://localhost:5173,http://127.0.0.1:5173,https://gymgate.vercel.app";
  return originsEnv.split(",").map((origin) => origin.trim());
};

/**
 * Builds and configures the Express app without starting the listener.
 * This makes it testable via supertest (createApp()).
 */
export const createApp = (): Express => {
  const app = express();
  app.disable("x-powered-by");
  // Behind a single reverse proxy hop (Traefik on Coolify / Railway's edge) —
  // trust only the first X-Forwarded-For entry so express-rate-limit sees the
  // real client IP instead of the proxy's, without trusting spoofable chains.
  app.set("trust proxy", 1);
  const allowedOrigins = parseAllowedOrigins();

  // Exercise photos (backend/uploads) are public files, so any page may read them. This stands before the allowlist
  // below, which answers an unlisted origin with an error: a photo then broke on the dev site and on previews.
  // A replaced photo always gets a new file name (`-vN`), so a browser may keep each file without asking again.
  const dirname = path.dirname(fileURLToPath(import.meta.url));
  const uploads = path.join(dirname, "..", "uploads");
  app.use("/uploads", cors({ origin: "*" }), webpPhotos(uploads), express.static(uploads, { immutable: true, maxAge: "365d" }));
  // Photos added in the admin panel are kept in the database (ADR 122); same address, asked for only when there is no such file.
  app.get("/uploads/exercise-photos/:name", cors({ origin: "*" }), sendPhotoFile);

  app.use(
    cors({
      origin: (
        origin: string | undefined,
        callback: (err: Error | null, allow?: boolean) => void,
      ) => {
        if (!origin) return callback(null, true);

        if (allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          console.error(`CORS policy: Origin ${origin} not allowed`);
          callback(new Error("Niedozwolone źródło żądania (CORS)"));
        }
      },
      credentials: true,
      methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-View-As"],
    }),
  );

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.header("Vary", "Origin");
    next();
  });

  // 1 MB: a full sync push (100 operations with notes) must fit; the 100 kb default
  // would answer 413 forever and block the app's outbox.
  app.use(express.json({ limit: "1mb" }));

  // PWA writes made offline before a merge of two exercises (ADR 123). Sync push does it per operation, under the account's lock.
  app.use(["/api/workouts", "/api/plans", "/api/coach"], async (req: Request, _res: Response, next: NextFunction) => {
    if (req.body) req.body = await followMerges(req.body);
    next();
  });

  // Health checks
  app.get("/", (_req: Request, res: Response) => {
    res.json({ status: "ok", message: "GymGate API is running" });
  });

  app.get("/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // Readiness: also checks the database. Used by the platform healthcheck, so a build that
  // boots but cannot reach the database never receives traffic.
  app.get("/health/db", async (_req: Request, res: Response) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: "ok", database: "ok" });
    } catch {
      res.status(503).json({ status: "error", database: "unreachable" });
    }
  });

  app.use("/api/auth", authRouter);
  app.use("/api/exercises", exerciseRouter);
  app.use("/api/gyms", gymRouter);
  app.use("/api/gym-machines", gymMachineRouter);
  app.use("/api/gym-photos", gymPhotoRouter);
  app.use("/api/shares", shareRouter);
  app.use("/api/users", userRouter);
  app.use("/api/workouts", workoutRouter);
  app.use("/api/plans", planRouter);
  app.use("/api/sync", syncRouter);
  app.use("/api/feedback", feedbackRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/coach", coachRouter);

  // Centralny error-handler: AppError -> jego status, ZodError -> 400, reszta -> 500.
  app.use(
    (err: Error, _req: Request, res: Response, _next: NextFunction): void => {
      // Malformed JSON or an oversized body (body-parser): the client's fault, not a 500.
      const httpStatus = (err as { status?: number }).status;
      if (!(err instanceof AppError) && httpStatus && httpStatus >= 400 && httpStatus < 500) {
        res.status(httpStatus).json({ success: false, error: "Nieprawidłowe żądanie" });
        return;
      }

      if (err instanceof ZodError) {
        res.status(400).json({
          success: false,
          error: "Nieprawidłowe dane",
          details: err.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        });
        return;
      }

      sendError(res, err);
    },
  );

  return app;
};

export default createApp;
