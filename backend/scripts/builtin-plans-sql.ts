/**
 * SQL that adds built-in plans to a database that already runs (ADR 115), for a new migration:
 *
 *   tsx scripts/builtin-plans-sql.ts "FBW Kobieta 4 dni" ["<another plan>" …] | sed -n '/^CREATE TEMP/,$p'   (the client logs a line first)
 *
 * A plan is added whole or not at all, and only when a day of that name is not there. An exercise is found by the id of
 * the committed catalogue, then by its name; a plan with an unknown exercise is skipped, so a deploy never fails on it.
 */
import { pathToFileURL } from "node:url";
import { loadBuiltinSnapshot } from "../prisma/builtinSnapshot.js";
import { builtinDays } from "../prisma/seedWorkoutPlans.js";

const text = (value: string) => `'${value.replaceAll("'", "''")}'`;

export function builtinPlansSql(programs: readonly string[]): string {
  const idByName = new Map(loadBuiltinSnapshot()!.map((e) => [e.name, e.id]));
  const rows = programs.flatMap((program) => {
    const days = builtinDays.filter((d) => d.programName === program);
    if (days.length === 0) throw new Error(`No built-in plan "${program}"`);
    return days.flatMap((d) =>
      d.exercises.map((name, order) => {
        const id = idByName.get(name);
        if (!id) throw new Error(`"${name}" is not in the catalogue`);
        return `  (${[text(d.programId), text(program), text(d.audience), d.dayOrder, text(d.dayName), text(d.shortName), order, text(id), text(name)].join(", ")})`;
      }),
    );
  });
  return `CREATE TEMP TABLE "_new_plan_items" (
  "programId" TEXT, "programName" TEXT, "audience" TEXT, "dayOrder" INTEGER, "dayName" TEXT, "shortName" TEXT,
  "orderInPlan" INTEGER, "exerciseId" TEXT, "exerciseName" TEXT
);

INSERT INTO "_new_plan_items" VALUES
${rows.join(",\n")};

-- The catalogue's id, else a built-in exercise of the same name; NULL = this database does not have it.
UPDATE "_new_plan_items" AS n SET "exerciseId" = (
  SELECT e."id" FROM "exercises" AS e
  WHERE (e."creatorUserId" IS NULL OR e."creatorUserId" = '1') AND (e."id" = n."exerciseId" OR e."name" = n."exerciseName")
  ORDER BY (e."id" = n."exerciseId") DESC, e."id" LIMIT 1
);
DELETE FROM "_new_plan_items" WHERE "programName" IN (SELECT "programName" FROM "_new_plan_items" WHERE "exerciseId" IS NULL);
DELETE FROM "_new_plan_items" WHERE "programName" IN (SELECT "programName" FROM "workout_plans" WHERE "creatorUserId" IS NULL AND "programName" IS NOT NULL);

INSERT INTO "workout_plans" ("id", "name", "shortName", "creatorUserId", "isPublic", "audience", "programId", "programName", "dayName", "dayOrder", "updatedAt")
SELECT DISTINCT md5('gymgate-builtin-day:' || "programName" || ' - ' || "dayName")::uuid::text, "programName" || ' - ' || "dayName", "shortName",
  NULL, true, "audience"::"PlanAudience", "programId", "programName", "dayName", "dayOrder", CURRENT_TIMESTAMP
FROM "_new_plan_items";

INSERT INTO "workout_plan_items" ("id", "planId", "exerciseId", "orderInPlan")
SELECT gen_random_uuid()::text, md5('gymgate-builtin-day:' || "programName" || ' - ' || "dayName")::uuid::text, "exerciseId", "orderInPlan"
FROM "_new_plan_items"
ON CONFLICT ("planId", "exerciseId") DO NOTHING;

DROP TABLE "_new_plan_items";
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(builtinPlansSql(process.argv.slice(2)));
