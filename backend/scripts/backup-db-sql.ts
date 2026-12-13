import { PrismaClient } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";

const prisma = new PrismaClient();

function escapeSqlValue(val: unknown): string {
  if (val === null || val === undefined) {
    return "NULL";
  }
  if (typeof val === "boolean") {
    return val ? "TRUE" : "FALSE";
  }
  if (typeof val === "number") {
    return String(val);
  }
  if (val instanceof Date) {
    return `'${val.toISOString()}'::timestamp with time zone`;
  }
  if (Array.isArray(val)) {
    if (val.length === 0) {
      return "'{}'";
    }
    const escapedElements = val.map((item) => `"${String(item).replace(/"/g, '\\"')}"`).join(",");
    return `'{${escapedElements}}'`;
  }
  if (typeof val === "object") {
    // e.g. Decimal or custom object
    if ("toString" in val) {
      const str = String(val);
      if (!isNaN(Number(str))) return str;
      return `'${str.replace(/'/g, "''")}'`;
    }
    return `'${JSON.stringify(val).replace(/'/g, "''")}'`;
  }
  // String
  return `'${String(val).replace(/'/g, "''")}'`;
}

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

  const sqlStatements: string[] = [
    `-- ==========================================================`,
    `-- GymGate Supabase PostgreSQL Backup`,
    `-- Exported at: ${new Date().toISOString()}`,
    `-- Total tables: 13`,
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
    ...generateTableInserts("users", users.map((u) => ({ ...u, activeWorkoutId: null, defaultGymId: null }))),
    ...generateTableInserts("gyms", gyms),
    ...generateTableInserts("exercises", exercises),
    ...generateTableInserts("exercise_photos", exercisePhotos),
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
      // Json column: write it as a JSON text literal (the generic array branch would emit a Postgres array).
      workoutPlanVersions.map((v) => ({ ...v, exercises: JSON.stringify(v.exercises) })),
    ),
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
  console.log(`   - exercises: ${exercises.length}`);
  console.log(`   - workouts: ${workouts.length}`);
  console.log(`   - workout_items: ${workoutItems.length}`);
  console.log(`   - workout_sets: ${workoutSets.length}`);
  console.log(`   - workout_plans: ${workoutPlans.length}`);
  console.log(`   - exercise_user_stats: ${exerciseUserStats.length}`);
}

createSqlBackup()
  .catch((err) => {
    console.error("❌ Błąd podczas tworzenia backupu SQL:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
