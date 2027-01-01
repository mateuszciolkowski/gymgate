/**
 * Adds new built-in content to the shared (dev + prod) database by hand; the seeds refuse to run there.
 *
 *   tsx scripts/add-builtin-content.ts            → dry run: does everything in a transaction, reports, rolls back
 *   tsx scripts/add-builtin-content.ts --commit   → the same, saved
 *
 * 1. Exercises of builtinExercises.json that the database does not have (by id). Existing ones are never changed.
 * 2. Own copies of the present built-in FBW for people who train on it and have no active plan.
 * 3. The built-in FBW rows move to a new version with the new exercises; the old list stays in the version history and
 *    the workouts keep their link.
 * 4. Missing built-in plans (the plan seed, which only adds).
 * Before saving it compares every row that was there: only the built-in FBW may differ and nothing may be gone.
 * Photos are added separately by scripts/exercise-photos.ts, after the files are deployed. Make a backup first.
 */
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { loadBuiltinSnapshot } from "../prisma/builtinSnapshot.js";
import { builtinDays, planExerciseIds, seedWorkoutPlans } from "../prisma/seedWorkoutPlans.js";
import prisma from "../src/config/database.js";
import { db, runInLongTx } from "../src/config/txContext.js";
import { PlanRepository } from "../src/modules/plan/plan.repository.js";

const plans = new PlanRepository();
const SCRIPT_USER = "script"; // Only scopes the isFavorite flag of returned plans; not stored.
const MIN_WORKOUTS = 2;

const TABLES = [
  "users", "gyms", "gym_machines", "exercises", "exercise_photos", "workout_plans", "workout_plan_items", "workout_plan_versions",
  "workouts", "workout_items", "workout_sets", "exercise_user_stats", "exercise_pending_notes", "user_favorite_plans",
  "coach_links", "coach_plan_notices", "coach_settings_notices",
];

export type Fingerprint = Map<string, string>;

/** "table:id" -> hash of the whole row, for every table with user or built-in data. */
export async function fingerprint(): Promise<Fingerprint> {
  const all: Fingerprint = new Map();
  for (const table of TABLES) {
    const rows = await db().$queryRawUnsafe<{ id: string; hash: string }[]>(`SELECT id, md5(t::text) AS hash FROM "${table}" t`);
    for (const r of rows) all.set(`${table}:${r.id}`, r.hash);
  }
  return all;
}

/** Rows that disappeared or changed, except the allowed ones. */
export function unexpectedChanges(before: Fingerprint, after: Fingerprint, allowed: ReadonlySet<string>): string[] {
  return [...before].flatMap(([key, hash]) => {
    if (allowed.has(key) || after.get(key) === hash) return [];
    return [`${key} ${after.has(key) ? "changed" : "is gone"}`];
  });
}

async function addExercises() {
  const snapshot = loadBuiltinSnapshot();
  if (!snapshot) throw new Error("builtinExercises.json is missing");
  const existing = await db().exercise.findMany({ select: { id: true, name: true, creatorUserId: true } });
  const ids = new Set(existing.map((e) => e.id));
  const builtinNames = new Set(existing.filter((e) => e.creatorUserId === null || e.creatorUserId === "1").map((e) => e.name));
  for (const { photos: _photos, ...exercise } of snapshot.filter((e) => !ids.has(e.id))) {
    if (builtinNames.has(exercise.name)) throw new Error(`Exercise "${exercise.name}" is already there under another id`);
    await db().exercise.create({ data: exercise as never });
    console.log(`+ exercise: ${exercise.name}`);
  }
}

/** Moves the built-in FBW rows whose exercises differ to a new version; returns the keys of the rows this may change. */
async function updateFbw(): Promise<Set<string>> {
  const idByName = await planExerciseIds();
  const allowed = new Set<string>();
  const rows = await db().workoutPlan.findMany({
    where: { creatorUserId: null, name: { in: builtinDays.map((d) => d.name) } },
    include: { items: { orderBy: { orderInPlan: "asc" } } },
  });
  const outdated = rows.flatMap((row) => {
    const day = builtinDays.find((d) => d.name === row.name)!;
    const exerciseIds = day.exercises.map((name) => idByName.get(name)!);
    return row.items.map((i) => i.exerciseId).join() === exerciseIds.join() ? [] : [{ row, exerciseIds }];
  });

  const programs = [...new Set(outdated.map((o) => o.row.programId).filter((id) => id !== null))];
  for (const programId of programs) await copyForRegulars(programId);

  for (const { row, exerciseIds } of outdated) {
    allowed.add(`workout_plans:${row.id}`);
    for (const item of row.items) allowed.add(`workout_plan_items:${item.id}`);
    await plans.startNewVersion(row.id, SCRIPT_USER);
    await plans.update(row.id, { exerciseIds, alternatives: {}, supersetGroups: {} }, SCRIPT_USER);
    console.log(`~ new version ${row.currentVersion + 1}: ${row.name}`);
  }
  return allowed;
}

/** People with at least MIN_WORKOUTS finished workouts on this built-in plan and no active plan get it as their own. */
async function copyForRegulars(programId: string) {
  const days = await db().workoutPlan.findMany({
    where: { creatorUserId: null, programId },
    include: { items: { orderBy: { orderInPlan: "asc" } } },
    orderBy: { dayOrder: "asc" },
  });
  const done = await db().workout.groupBy({
    by: ["userId"],
    where: { status: "COMPLETED", workoutPlanId: { in: days.map((d) => d.id) } },
    _count: true,
  });
  for (const { userId, _count: count } of done) {
    if (count < MIN_WORKOUTS) continue;
    const { activePlanKey } = await db().user.findUniqueOrThrow({ where: { id: userId }, select: { activePlanKey: true } });
    const active = activePlanKey
      ? await db().workoutPlan.count({ where: { creatorUserId: userId, OR: [{ id: activePlanKey }, { programId: activePlanKey }] } })
      : 0;
    if (active > 0) continue;

    const programName = `${days[0]!.programName} (poprzedni)`;
    if (await db().workoutPlan.count({ where: { creatorUserId: userId, programName } })) continue;
    const copyId = randomUUID();
    for (const day of days) {
      const copy = await plans.create({
        name: `${programName} - ${day.dayName}`,
        creatorUserId: userId,
        isPublic: false,
        ...(day.audience !== null && { audience: day.audience }),
        programId: copyId,
        programName,
        dayName: day.dayName,
        dayOrder: day.dayOrder,
        dayOptional: day.dayOptional,
        exerciseIds: day.items.map((i) => i.exerciseId),
        alternatives: Object.fromEntries(day.items.map((i) => [i.exerciseId, i.alternativeExerciseIds])),
        supersetGroups: Object.fromEntries(day.items.flatMap((i) => (i.supersetGroup ? [[i.exerciseId, i.supersetGroup] as const] : []))),
      });
      await plans.addFavorite(userId, copy.id);
    }
    console.log(`+ copy "${programName}" for user ${userId.slice(0, 8)} (${count} workouts)`);
  }
}

class DryRun extends Error {}

async function main() {
  const commit = process.argv.includes("--commit");
  try {
    await runInLongTx(async () => {
      const before = await fingerprint();
      await addExercises();
      const allowed = await updateFbw();
      await seedWorkoutPlans();
      const after = await fingerprint();
      const problems = unexpectedChanges(before, after, allowed);
      if (problems.length > 0) throw new Error(`Rolled back, rows changed that must not:\n${problems.join("\n")}`);
      console.log(`✓ ${before.size} rows checked, ${allowed.size} replaced (built-in FBW), the rest identical; ${after.size} rows now`);
      if (!commit) throw new DryRun();
    });
    console.log("✅ Saved");
  } catch (e) {
    if (!(e instanceof DryRun)) throw e;
    console.log("Dry run: rolled back, nothing saved. Add --commit to save.");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
    .catch((e) => {
      console.error("❌ Failed, nothing saved:", e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
