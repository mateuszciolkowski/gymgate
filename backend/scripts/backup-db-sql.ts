import { PrismaClient } from "@prisma/client";
import * as fs from "fs";
import * as path from "path";
import { escapeSqlValue } from "./sqlValue.js";

const prisma = new PrismaClient();

/** Every table with data, each after the tables it points at. */
const TABLES = [
  "users", "gyms", "shared_machines", "gym_machines", "gym_machine_photos", "exercises", "exercise_photos", "exercise_gym_photos",
  "exercise_photo_files", "exercise_merges", "workout_plans", "workout_plan_items", "workouts", "workout_items", "workout_sets",
  "workout_shares", "exercise_user_stats", "exercise_pending_notes", "user_favorite_plans", "workout_plan_versions", "coach_links",
  "coach_plan_notices", "coach_settings_notices", "activity_log", "admin_log",
];
/** Not worth a copy: sessions, limits and the sync journal, which the triggers and the clients build again. Tables
 * with "_" in front (migrations and the copies they left behind) stay out too. */
const LEFT_OUT = ["auth_tokens", "refresh_tokens", "rate_limit_hits", "sync_changes", "sync_operations"];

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
  const backupDir = process.env.BACKUP_DIR ?? path.join(process.cwd(), "backups");
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  // Raw SELECT * instead of the generated models, so the backup also works when the database and the local
  // Prisma schema differ (e.g. right before a migration adds a column). One snapshot, so no row points at a missing one.
  type Row = Record<string, unknown>;
  const { data, jsonColumns } = await prisma.$transaction(
    async (tx) => {
      const existing = (await tx.$queryRawUnsafe<{ name: string }[]>(`SELECT tablename::text AS name FROM pg_tables WHERE schemaname = 'public'`)).map((t) => t.name);
      const unknown = existing.filter((t) => !t.startsWith("_") && !TABLES.includes(t) && !LEFT_OUT.includes(t));
      if (unknown.length > 0) throw new Error(`Tabele spoza kopii: ${unknown.join(", ")}. Dopisz je do TABLES albo LEFT_OUT w backup-db-sql.ts.`);
      const json = await tx.$queryRawUnsafe<{ key: string }[]>(
        `SELECT table_name || '.' || column_name AS key FROM information_schema.columns WHERE table_schema = 'public' AND data_type IN ('json', 'jsonb')`,
      );
      const rows = new Map<string, Row[]>();
      for (const table of TABLES) if (existing.includes(table)) rows.set(table, await tx.$queryRawUnsafe<Row[]>(`SELECT * FROM "${table}"`));
      return { data: rows, jsonColumns: new Set(json.map((c) => c.key)) };
    },
    { isolationLevel: "RepeatableRead", maxWait: 30_000, timeout: 600_000 },
  );
  // Json columns go in as JSON text: an empty array would otherwise come out as the Postgres array literal '{}'.
  const ready = (table: string) =>
    data.get(table)!.map((row) => Object.fromEntries(Object.entries(row).map(([c, v]) => [c, v != null && jsonColumns.has(`${table}.${c}`) ? JSON.stringify(v) : v])));
  const users = data.get("users") ?? [];

  const sqlStatements: string[] = [
    `-- ==========================================================`,
    `-- GymGate Supabase PostgreSQL Backup`,
    `-- Exported at: ${new Date().toISOString()}`,
    `-- Total tables: ${data.size}`,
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
    ...[...data.keys()].flatMap((table) =>
      // users point at workouts and gyms, which are inserted later: insert NULL first, restore it at the end.
      generateTableInserts(table, table === "users" ? ready(table).map((u) => ({ ...u, activeWorkoutId: null, defaultGymId: null })) : ready(table)),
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
  for (const [table, rows] of data) console.log(`   - ${table}: ${rows.length}`);
}

createSqlBackup()
  .catch((err) => {
    console.error("❌ Błąd podczas tworzenia backupu SQL:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
