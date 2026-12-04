import "dotenv/config";

import prisma from "./config/database.js";
import { createApp } from "./app.js";
import { purgeExpiredRefreshTokens } from "./modules/auth/auth.mobile.service.js";
import { purgeOldSyncData } from "./modules/sync/sync.pull.service.js";

// Fail at start, not on the first request, when required configuration is missing.
const dbUrlVar = process.env.DB_ENV === "local" ? "DATABASE_URL_LOCAL" : "DATABASE_URL";
for (const name of ["JWT_SECRET", dbUrlVar]) {
  if (!process.env[name]) {
    console.error(`FATAL: missing environment variable ${name}`);
    process.exit(1);
  }
}

const app = createApp();

// Railway uses PORT, locally API_PORT
const PORT: number =
  Number(process.env.PORT) || Number(process.env.API_PORT) || 3000;
console.log(`📌 Using PORT: ${PORT}`);

process.on("unhandledRejection", (reason: unknown, promise: Promise<unknown>) => {
  console.error("WARNING: Unhandled Rejection at:", promise, "reason:", reason);
});

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 GymGate API LIVE at: http://0.0.0.0:${PORT}`);
});

// Graceful shutdown: stop accepting connections, let in-flight requests finish
// (a deploy must not cut a write in half), then close Prisma.
let shuttingDown = false;
const gracefulShutdown = (signal: string, exitCode = 0) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n🛑 Received ${signal}. Shutting down gracefully...`);
  // Forced exit if a request hangs.
  setTimeout(() => process.exit(exitCode || 1), 10_000).unref();
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(exitCode));
  });
  server.closeIdleConnections();
};

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));

// After an uncaught exception the process state is unknown: log, drain and exit non-zero
// so the platform restarts it.
process.on("uncaughtException", (err: Error) => {
  console.error("FATAL: Uncaught Exception:", err.message);
  console.error("STACK:", err.stack);
  gracefulShutdown("uncaughtException", 1);
});

// Timeout for slow requests
server.timeout = 30000;

// Retention (PLAN 5.4): journal and processed operations older than 90 days, at start and daily.
const runPurge = () =>
  Promise.all([purgeOldSyncData(), purgeExpiredRefreshTokens()]).catch((err: unknown) => console.error("Sync purge failed:", err instanceof Error ? err.message : err));
void runPurge();
setInterval(runPurge, 24 * 60 * 60 * 1000).unref();
