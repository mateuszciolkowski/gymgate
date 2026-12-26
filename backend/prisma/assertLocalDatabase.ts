/**
 * The seeds are for local databases only: dev and prod share one database with real training data. A host without a
 * dot is a local one too (a docker service such as `postgres`). New built-in content reaches the shared database only
 * through `scripts/add-builtin-content.ts`.
 */
export function assertLocalDatabase(env: NodeJS.ProcessEnv = process.env): void {
  const url = env.DB_ENV === "local" ? env.DATABASE_URL_LOCAL : env.DATABASE_URL;
  let host = "";
  try {
    host = new URL(url ?? "").hostname;
  } catch {
    // An unreadable address is refused below.
  }
  if (!host || (host !== "127.0.0.1" && host !== "[::1]" && host.includes("."))) {
    throw new Error(`Seed refused: "${host || "no database address"}" is not a local database. Use scripts/add-builtin-content.ts for the shared one.`);
  }
}
