/**
 * Gives five built-in exercises their Polish names (ADR 131) in a database the seeds refuse to touch (ADR 099).
 *
 *   tsx scripts/rename-builtin-exercises.ts            → dry run: does it in a transaction, reports, rolls back
 *   tsx scripts/rename-builtin-exercises.ts --commit   → the same, saved
 *
 * Changes only the name, only of these ids and only while the row still has the old name; the new name comes from
 * builtinExercises.json. Before saving it compares every row that was there: nothing else may differ or be gone.
 * Safe to run again. Make a backup first, and run it before add-builtin-content.ts, which looks exercises up by name.
 */
import { pathToFileURL } from "node:url";
import { loadBuiltinSnapshot } from "../prisma/builtinSnapshot.js";
import prisma from "../src/config/database.js";
import { db, runInLongTx } from "../src/config/txContext.js";
import { fingerprint, unexpectedChanges } from "./add-builtin-content.js";

/** Id → the name before ADR 131. */
export const OLD_NAMES: Readonly<Record<string, string>> = {
  "708ca767-dbcc-44bf-b798-10d760f0fdef": "Plank",
  "06ec7e10-8ac2-4291-b825-ec92589e4616": "Plank boczny",
  "8034089f-0867-4fae-8cbc-375452531fa0": "Hollow body hold",
  "750b36c9-354d-40f7-81c6-75c31a929157": "Farmer walk",
  "2b90ac24-c32d-44f4-99b4-b8fbdc453c08": "Dead bug",
};

class DryRun extends Error {}

/** Returns "old → new" for each exercise it renamed (or, in a dry run, would rename). */
export async function renameBuiltinExercises(commit: boolean): Promise<string[]> {
  const newNames = new Map((loadBuiltinSnapshot() ?? []).map((e) => [e.id, e.name]));
  const renamed: string[] = [];
  try {
    await runInLongTx(async () => {
      const before = await fingerprint();
      const allowed = new Set<string>();
      for (const [id, oldName] of Object.entries(OLD_NAMES)) {
        const name = newNames.get(id);
        if (!name) throw new Error(`${oldName} (${id}) is missing in builtinExercises.json`);
        const { count } = await db().exercise.updateMany({
          where: { id, name: oldName, OR: [{ creatorUserId: null }, { creatorUserId: "1" }] },
          data: { name },
        });
        if (count === 0) continue;
        allowed.add(`exercises:${id}`);
        renamed.push(`${oldName} → ${name}`);
      }
      const problems = unexpectedChanges(before, await fingerprint(), allowed);
      if (problems.length > 0) throw new Error(`Rolled back, rows changed that must not:\n${problems.join("\n")}`);
      console.log(`✓ ${before.size} rows checked; renamed:\n${renamed.map((r) => `  ${r}`).join("\n") || "  nothing to change"}`);
      if (!commit) throw new DryRun();
    });
    console.log("✅ Saved");
  } catch (e) {
    if (!(e instanceof DryRun)) throw e;
    console.log("Dry run: rolled back, nothing saved. Add --commit to save.");
  }
  return renamed;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  renameBuiltinExercises(process.argv.includes("--commit"))
    .catch((e) => {
      console.error("❌ Failed, nothing saved:", e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
