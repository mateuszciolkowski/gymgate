import { createHash } from "node:crypto";
import prisma from "../src/config/database.js";
import { PlanRepository } from "../src/modules/plan/plan.repository.js";

const planRepository = new PlanRepository();
// Only scopes the isFavorite flag of the returned plan; not stored anywhere.
const SEED_USER_ID = "seed";

/**
 * Single source of truth for built-in workout plans: one plan per series, `versions` oldest first
 * (the last one is the plan itself, the earlier ones become its history, #338).
 * Requires all referenced exercises to exist already (see seedExercises.ts).
 */
export const planDefinitions: { name: string; shortName: string; versions: string[][] }[] = [
  {
    name: "FBW Mężczyzna - Trening A",
    shortName: "FBW Trening A",
    versions: [
      [
        "Podciąganie na drążku nachwytem",
        "Przysiady bułgarskie",
        "Glute bridge",
        "Wyciskanie hantli na ławce skośnej",
        "Uginanie na modlitewniku",
        "Wyciskanie francuskie hantlem",
      ],
      [
        "Przysiady bułgarskie",
        "Hip thrust ze sztangą",
        "Wyciskanie hantli na ławce skośnej",
        "Podciąganie na drążku nachwytem",
        "Bayesian curl",
        "Face pulls",
        "Wyprosty ramion z linkami wyciągu dolnego nad głową",
      ],
    ],
  },
  {
    name: "FBW Mężczyzna - Trening B",
    shortName: "FBW Trening B",
    versions: [
      [
        "Wyciskanie sztangi nad głowę (OHP)",
        "Wiosłowanie focze hantlami na ławce skośnej",
        "Dipy na poręczach",
        "Uginanie na ławce skośnej",
        "Wspięcia na palce siedząc",
        "Wznosy tułowia na ławce rzymskiej",
        "Rozpiętki na maszynie",
      ],
      [
        "Martwy ciąg rumuński",
        "Wypychanie nóg na suwnicy",
        "Wiosłowanie na maszynie",
        "Wyciskanie hantli nad głowę",
        "Uginanie hantli siedząc",
        "Rozpiętki na maszynie",
        "Rozpiętki odwrotne na maszynie",
        "Wypychanie łydek na suwnicy",
      ],
    ],
  },
  {
    name: "FBW Mężczyzna - Trening C",
    shortName: "FBW Trening C",
    versions: [
      [
        "Wyciskanie sztangi na ławce płaskiej",
        "Martwy ciąg klasyczny",
        "Wypychanie nóg na suwnicy",
        "Prostowanie ramienia na wyciągu jednorącz",
        "Uginanie sztangi łamanej",
        "Uginanie hantli młotkowe",
        "Odwodzenie linki wyciągu jednorącz na tył barku",
      ],
      [
        "Wyciskanie sztangi na ławce skośnej",
        "Ściąganie drążka wyciągu górnego",
        "Unoszenie hantli bokiem",
        "Prostowanie nóg na maszynie",
        "Prostowanie ramienia na wyciągu jednorącz",
        "Uginanie hantli młotkowe",
      ],
    ],
  },
  {
    name: "FBW Kobieta - Trening A",
    shortName: "FBW Trening A",
    versions: [
      [
        "Przysiady bułgarskie",
        "Glute bridge",
        "Ściąganie drążka wyciągu górnego",
        "Wznosy tułowia na ławce rzymskiej",
        "Uginanie hantli młotkowe",
        "Francuskie wyciskanie hantli nad głowę",
        "Unoszenie hantli bokiem",
      ],
      [
        "Przysiady bułgarskie",
        "Glute bridge",
        "Podciągnie na maszynie",
        "Wznosy tułowia na ławce rzymskiej",
        "Prostowanie ramion na wyciągu z liną",
        "Uginanie hantli młotkowe",
        "Face pulls",
      ],
    ],
  },
  {
    name: "FBW Kobieta - Trening B",
    shortName: "FBW Trening B",
    versions: [
      [
        "Martwy ciąg rumuński",
        "Przysiad sumo",
        "Wiosłowanie na wyciągu dolnym",
        "Odwodzenie nogi na maszynie",
        "Wspięcia na palce siedząc",
        "Prostowanie ramion na wyciągu z liną",
      ],
      [
        "Przysiad sumo",
        "Wypychanie nóg na suwnicy",
        "Kickback na wyciągu",
        "Ściąganie drążka wyciągu górnego",
        "Wyciskanie hantli na ławce skośnej",
        "Francuskie wyciskanie hantli nad głowę",
        "Prostowanie nóg na maszynie",
        "Wypychanie łydek na suwnicy",
      ],
    ],
  },
  {
    name: "FBW Kobieta - Trening C",
    shortName: "FBW Trening C",
    versions: [
      [
        "Martwy ciąg rumuński",
        "Step up",
        "Wiosłowanie hantlem",
        "Prostowanie nóg na maszynie",
        "Wyciskanie hantli nad głowę",
        "Uginanie na modlitewniku",
      ],
    ],
  },
];

/**
 * Day fields of a built-in "<plan> - Trening <letter>" (ADR 065); same rule and same programId as migration
 * 20261220150000_add_plan_days (md5 of the prefix read as a UUID), so a fresh database matches the migrated one.
 */
export function builtinDay(name: string) {
  const match = /^(FBW (?:Mężczyzna|Kobieta)) - (Trening ([A-Z]))$/.exec(name);
  if (!match) return {};
  const hex = createHash("md5").update(`gymgate-builtin-program:${match[1]}`).digest("hex");
  return {
    programId: `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`,
    programName: match[1]!,
    dayName: match[2]!,
    dayOrder: match[3]!.charCodeAt(0) - 65,
  };
}

export async function seedWorkoutPlans() {
  console.log("🌱 Seeding built-in workout plans...");

  const allNames = Array.from(
    new Set(planDefinitions.flatMap((p) => p.versions.flat())),
  );
  const dbExercises = await prisma.exercise.findMany({
    where: { name: { in: allNames } },
    select: { id: true, name: true, creatorUserId: true },
  });

  const byName = new Map<string, string>();
  for (const ex of dbExercises) {
    if (!byName.has(ex.name) || ex.creatorUserId === null) {
      byName.set(ex.name, ex.id);
    }
  }

  const missing = allNames.filter((n) => !byName.has(n));
  if (missing.length > 0) {
    throw new Error(
      `Missing exercises required by built-in plans: ${missing.join(", ")}`,
    );
  }

  const existingPlans = await prisma.workoutPlan.findMany({
    where: { creatorUserId: null },
  });
  const existingNames = new Set(existingPlans.map((p) => p.name));
  const definitionNames = new Set(planDefinitions.map((p) => p.name));

  // Delete plans no longer in definitions
  for (const existing of existingPlans) {
    if (!definitionNames.has(existing.name)) {
      await prisma.workoutPlan.delete({ where: { id: existing.id } });
      console.log(`✓ Removed obsolete built-in plan: ${existing.name}`);
    }
  }

  for (const plan of planDefinitions) {
    // An existing plan is never rewritten: its content is the newest version and may be newer than
    // this file (the history lives in the database, #338), and its ID must stay stable for clients.
    if (existingNames.has(plan.name)) {
      console.log(`✓ Built-in plan already there: ${plan.name}`);
      continue;
    }
    const idsOf = (names: string[]) => names.map((name) => byName.get(name)!);
    // The oldest version is created, every later one is "new version" plus an edit through the repository
    // (update alone only rewrites the current version, ADR 046), so the plan gets versions 1..N.
    const [first, ...later] = plan.versions;
    const created = await planRepository.create({
      name: plan.name,
      shortName: plan.shortName,
      creatorUserId: null,
      isPublic: true,
      // Same rule as migration 20261220120000_add_plan_audience (ADR 058).
      audience: plan.name.includes("Kobieta") ? "FEMALE" : plan.name.includes("Mężczyzna") ? "MALE" : "UNISEX",
      exerciseIds: idsOf(first!),
      ...builtinDay(plan.name),
    });
    for (const names of later) {
      await planRepository.startNewVersion(created.id, SEED_USER_ID);
      await planRepository.update(created.id, { exerciseIds: idsOf(names) }, SEED_USER_ID);
    }
    console.log(`✓ Created built-in plan: ${plan.name} (${plan.versions.length} version(s))`);
  }
}
