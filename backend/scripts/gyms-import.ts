/**
 * Loads prisma/data/gyms-pl.json into the database (#249, ADR 018).
 *
 *   npx tsx scripts/gyms-import.ts            # dry run: prints what would change
 *   npx tsx scripts/gyms-import.ts --apply    # writes; dev and prod share the database, so back it up first
 *
 * Keyed by `osmId`: a second run changes nothing, and a gym is never deleted (workouts may link to it).
 * Each changed row reaches the clients through the sync trigger.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { PrismaClient } from "@prisma/client";
import type { GymSeed } from "./gyms-osm.js";

const DATA = new URL("../prisma/data/gyms-pl.json", import.meta.url);

export async function importGyms(prisma: PrismaClient, rows: GymSeed[], apply: boolean) {
  const existing = new Map(
    (await prisma.gym.findMany({ where: { osmId: { not: null } } })).map((g) => [g.osmId as string, g]),
  );
  const added = rows.filter((r) => !existing.has(r.osmId));
  const changed = rows.filter((r) => {
    const g = existing.get(r.osmId);
    return g && (Object.keys(r) as Array<keyof GymSeed>).some((k) => g[k] !== r[k]);
  });
  if (apply) {
    await prisma.$transaction(
      async (tx) => {
        await tx.gym.createMany({ data: added });
        for (const { osmId, ...data } of changed) await tx.gym.update({ where: { osmId }, data });
      },
      { timeout: 120_000 },
    );
  }
  return { total: rows.length, added: added.length, changed: changed.length };
}

async function main(): Promise<void> {
  const apply = process.argv.includes("--apply");
  const { default: prisma } = await import("../src/config/database.js");
  const rows = JSON.parse(readFileSync(DATA, "utf8")) as GymSeed[];
  const { host } = new URL(process.env.DATABASE_URL ?? "postgresql://unknown");
  console.log(`database: ${host}`, apply ? "APPLY" : "dry run", await importGyms(prisma, rows, apply));
  await prisma.$disconnect();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
