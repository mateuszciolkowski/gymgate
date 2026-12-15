import { migrations } from "./migrations/migrations";
import type { Db } from "./types";

/**
 * Applies pending migrations (idempotent). Call once after opening, before the first read. Driver independent.
 * `list` is only for tests that start from an older build's schema.
 */
export function applyMigrations(db: Db, list: typeof migrations = migrations): void {
  // `dialect`/`session` are public on every Drizzle SQLite database, and sync dialects migrate synchronously.
  const d = db as unknown as {
    dialect: { migrate(m: typeof migrations, session: unknown): void };
    session: unknown;
  };
  d.dialect.migrate(list, d.session);
}
