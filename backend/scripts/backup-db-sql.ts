import { PrismaClient } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";
import { escapeSqlValue } from "./sqlValue.js";

const prisma = new PrismaClient();

// Json columns go in as JSON text: an empty array would otherwise come out as the Postgres array literal '{}'.
const json = (val: unknown) => (val == null ? null : JSON.stringify(val));

function generateTableInserts(tableName: string, rows: Record<string, unknown>[]): string[] {
  if (rows.length === 0) return [];
  const sqlLines: string[] = [];
  sqlLines.push(`-- Table: ${tableName} (${rows.length} rows)`);

  for (const row of rows) {
    const columns = Object.keys(row);
    const escapedColumns = columns.map((col) => `"${col}"`).join(", ");
    const values = columns.map((col) => escapeSqlValue(row[col])).join(", ");
    sqlLines.push(`INSERT INTO "${tableName}" (${escapedColumns}) VALUES (${values}) ON CONFLICT DO NOTHING;`);
  }

  sqlLines.push("");
  return sqlLines;
}

async function createSqlBackup() {
  console.log("Rozpoczynam generowanie pełnego zrzutu SQL z bazy Supabase...");

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupDir = path.join(process.cwd(), "backups");
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  // Raw SELECT * instead of the generated models, so the backup also works when the database and the local
  // Prisma schema differ (e.g. right before a migration adds a column). Proper foreign key order.
  type Row = Record<string, unknown>;
  const all = (table: string) => prisma.$queryRawUnsafe<Row[]>(`SELECT * FROM "${table}"`);
  const users = await all("users");
  const gyms = await all("gyms");
  const gymMachines = await all("gym_machines");
  const exercises = await all("exercises");
  const exercisePhotos = await all("exercise_photos");
  const workoutPlans = await all("workout_plans");
  const workoutPlanItems = await all("workout_plan_items");
  const workouts = await all("workouts");
  const workoutItems = await all("workout_items");
  const workoutSets = await all("workout_sets");
  const exerciseUserStats = await all("exercise_user_stats");
  const exercisePendingNotes = await all("exercise_pending_notes");
  const userFavoritePlans = await all("user_favorite_plans");
  const workoutPlanVersions = await all("workout_plan_versions");
  // Missing until the coach migration (ADR 074) runs, and the backup is made before migrations.
  const [coach] = await prisma.$queryRawUnsafe<{ exists: boolean }[]>(`SELECT to_regclass('coach_plan_notices') IS NOT NULL AS "exists"`);
  const coachLinks = coach?.exists ? await all("coach_links") : [];
  const coachPlanNotices = coach?.exists ? await all("coach_plan_notices") : [];
  // Missing until the migration of ADR 174 runs.
  const [settingsNotice] = await prisma.$queryRawUnsafe<{ exists: boolean }[]>(`SELECT to_regclass('coach_settings_notices') IS NOT NULL AS "exists"`);
  const coachSettingsNotices = settingsNotice?.exists ? await all("coach_settings_notices") : [];

  // Missing until the migration of ADR 105 runs.
  const [gymPhoto] = await prisma.$queryRawUnsafe<{ exists: boolean }[]>(`SELECT to_regclass('exercise_gym_photos') IS NOT NULL AS "exists"`);
  const exerciseGymPhotos = gymPhoto?.exists ? await all("exercise_gym_photos") : [];

  // Missing until the migration of ADR 122 runs.
  const [photoFile] = await prisma.$queryRawUnsafe<{ exists: boolean }[]>(`SELECT to_regclass('exercise_photo_files') IS NOT NULL AS "exists"`);
  const exercisePhotoFiles = photoFile?.exists ? await all("exercise_photo_files") : [];

  // Missing until the migration of ADR 123 runs.
  const [merge] = await prisma.$queryRawUnsafe<{ exists: boolean }[]>(`SELECT to_regclass('exercise_merges') IS NOT NULL AS "exists"`);
  const exerciseMerges = merge?.exists ? await all("exercise_merges") : [];

  const sqlStatements: string[] = [
    `-- ==========================================================`,
    `-- GymGate Supabase PostgreSQL Backup`,
    `-- Exported at: ${new Date().toISOString()}`,
    `-- Total tables: 19`,
    `-- ==========================================================`,
    ``,
    `SET statement_timeout = 0;`,
    `SET client_encoding = 'UTF8';`,
    `SET standard_conforming_strings = on;`,
    ``,
    `BEGIN;`,
    ``,
    // Left in the shared database by the reverted #107 and unknown to the migrations: without it a restore into
    // a clean schema fails.
    `ALTER TABLE "exercises" ADD COLUMN IF NOT EXISTS "videoUrl" TEXT;`,
    ``,
    // users point at workouts and gyms, which are inserted later: insert NULL first, restore it at the end.
    ...generateTableInserts("users", users.map((u) => ({ ...u, weeklyGoals: json(u.weeklyGoals), bodyWeights: json(u.bodyWeights), timedExercises: json(u.timedExercises), hintSettings: json(u.hintSettings), trainingSettings: json(u.trainingSettings), activeWorkoutId: null, defaultGymId: null }))),
    ...generateTableInserts("gyms", gyms),
    // workout_items.gymMachineId points here: machines go in before the items.
    ...generateTableInserts("gym_machines", gymMachines),
    ...generateTableInserts("exercises", exercises),
    ...generateTableInserts("exercise_photos", exercisePhotos),
    ...generateTableInserts("exercise_gym_photos", exerciseGymPhotos),
    ...generateTableInserts("exercise_photo_files", exercisePhotoFiles),
    ...generateTableInserts("exercise_merges", exerciseMerges),
    ...generateTableInserts("workout_plans", workoutPlans),
    ...generateTableInserts("workout_plan_items", workoutPlanItems),
    ...generateTableInserts("workouts", workouts),
    ...generateTableInserts("workout_items", workoutItems),
    ...generateTableInserts("workout_sets", workoutSets),
    ...generateTableInserts("exercise_user_stats", exerciseUserStats),
    ...generateTableInserts("exercise_pending_notes", exercisePendingNotes),
    ...generateTableInserts("user_favorite_plans", userFavoritePlans),
    ...generateTableInserts(
      "workout_plan_versions",
      workoutPlanVersions.map((v) => ({ ...v, exercises: json(v.exercises) })),
    ),
    ...generateTableInserts("coach_links", coachLinks),
    ...generateTableInserts("coach_plan_notices", coachPlanNotices.map((n) => ({ ...n, changes: json(n.changes) }))),
    ...generateTableInserts("coach_settings_notices", coachSettingsNotices.map((n) => ({ ...n, changes: json(n.changes) }))),
    ...users
      .filter((u) => u.activeWorkoutId)
      .map((u) => `UPDATE "users" SET "activeWorkoutId" = ${escapeSqlValue(u.activeWorkoutId)} WHERE "id" = ${escapeSqlValue(u.id)};`),
    ...users
      .filter((u) => u.defaultGymId)
      .map((u) => `UPDATE "users" SET "defaultGymId" = ${escapeSqlValue(u.defaultGymId)} WHERE "id" = ${escapeSqlValue(u.id)};`),
    `COMMIT;`,
    ``,
  ];

  const backupFilePath = path.join(backupDir, `${process.env.BACKUP_PREFIX ?? "supabase_backup"}_${timestamp}.sql`);
  fs.writeFileSync(backupFilePath, sqlStatements.join("\n"), "utf-8");

  console.log(`\n✅ Backup SQL został pomyślnie utworzony!`);
  console.log(`📁 Ścieżka do pliku: ${backupFilePath}`);
  console.log(`📊 Podsumowanie wygenerowanych instrukcji SQL:`);
  console.log(`   - users: ${users.length}`);
  console.log(`   - gyms: ${gyms.length}`);
  console.log(`   - gym_machines: ${gymMachines.length}`);
  console.log(`   - exercises: ${exercises.length}`);
  console.log(`   - workouts: ${workouts.length}`);
  console.log(`   - workout_items: ${workoutItems.length}`);
  console.log(`   - workout_sets: ${workoutSets.length}`);
  console.log(`   - workout_plans: ${workoutPlans.length}`);
  console.log(`   - exercise_user_stats: ${exerciseUserStats.length}`);
  console.log(`   - coach_links: ${coachLinks.length}`);
  console.log(`   - coach_plan_notices: ${coachPlanNotices.length}`);
  console.log(`   - coach_settings_notices: ${coachSettingsNotices.length}`);
}

createSqlBackup()
  .catch((err) => {
    console.error("❌ Błąd podczas tworzenia backupu SQL:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
