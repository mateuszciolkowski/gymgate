/**
 * Marks the built-in exercises that are timed by default (ADR 128) in a database the seeds refuse to touch (ADR 099).
 *
 *   tsx scripts/backfill-timed-exercises.ts            → dry run: does it in a transaction, reports, rolls back
 *   tsx scripts/backfill-timed-exercises.ts --commit   → the same, saved
 *
 * Changes only `timed` of the built-in exercises marked in builtinExercises.json. Before saving it compares every row that
 * was there: nothing else may differ or be gone. Safe to run again. Make a backup first.
 */
import { pathToFileURL } from "node:url";
import { loadBuiltinSnapshot } from "../prisma/builtinSnapshot.js";
import prisma from "../src/config/database.js";
import { db, runInLongTx } from "../src/config/txContext.js";
import { fingerprint, unexpectedChanges } from "./add-builtin-content.js";

class DryRun extends Error {}

/** Returns the names it marked (or, in a dry run, would mark). */
export async function backfillTimedExercises(commit: boolean): Promise<string[]> {
  const ids = (loadBuiltinSnapshot() ?? []).filter((e) => e.timed).map((e) => e.id);
  let names: string[] = [];
  try {
    await runInLongTx(async () => {
      const rows = await db().exercise.findMany({
        where: { id: { in: ids }, timed: false, OR: [{ creatorUserId: null }, { creatorUserId: "1" }] },
        select: { id: true, name: true },
      });
      names = rows.map((r) => r.name);
      const before = await fingerprint();
      await db().exercise.updateMany({ where: { id: { in: rows.map((r) => r.id) } }, data: { timed: true } });
      const problems = unexpectedChanges(before, await fingerprint(), new Set(rows.map((r) => `exercises:${r.id}`)));
      if (problems.length > 0) throw new Error(`Rolled back, rows changed that must not:\n${problems.join("\n")}`);
      console.log(`✓ ${before.size} rows checked; timed: ${names.join(", ") || "nothing to change"}`);
      if (!commit) throw new DryRun();
    });
    console.log("✅ Saved");
  } catch (e) {
    if (!(e instanceof DryRun)) throw e;
    console.log("Dry run: rolled back, nothing saved. Add --commit to save.");
  }
  return names;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  backfillTimedExercises(process.argv.includes("--commit"))
    .catch((e) => {
      console.error("❌ Failed, nothing saved:", e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
