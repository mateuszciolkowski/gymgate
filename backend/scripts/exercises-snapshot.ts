import { PrismaClient } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";
import { SNAPSHOT_PATH, serializeSnapshot, snapshotFromRows } from "../prisma/builtinSnapshot.js";

/**
 * Read-only (#365): writes the built-in exercises of the database in DATABASE_URL to prisma/data/builtinExercises.json.
 * Only `findMany` on exercises (with their photos); no plans, workouts or users are read, nothing is written to the database.
 */
const prisma = new PrismaClient();

async function main() {
  const rows = await prisma.exercise.findMany({
    where: { OR: [{ creatorUserId: null }, { creatorUserId: "1" }] },
    select: {
      id: true,
      name: true,
      muscleGroups: true,
      primaryMuscleGroups: true,
      muscles: true,
      primaryMuscles: true,
      equipment: true,
      familyId: true,
      compound: true,
      timed: true,
      description: true,
      creatorUserId: true,
      photos: { select: { id: true, photoStage: true, photoUrl: true } },
    },
  });
  const entries = snapshotFromRows(rows);
  fs.mkdirSync(path.dirname(SNAPSHOT_PATH), { recursive: true });
  fs.writeFileSync(SNAPSHOT_PATH, serializeSnapshot(entries));
  console.log(`✓ Wrote ${entries.length} built-in exercises to ${path.relative(process.cwd(), SNAPSHOT_PATH)}`);
}

main()
  .catch((e) => {
    console.error("❌ Snapshot failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
